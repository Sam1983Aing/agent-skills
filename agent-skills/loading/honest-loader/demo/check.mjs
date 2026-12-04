// Honest Loader: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// 1. The boot screen is on screen while the build first blocks the main thread (filmed frames, and Element Timing).
// 2. The bar only grows, follows the real build steps, and each step is named and given a frame before it blocks.
// 3. The light is compositor-only (its keyframes animate transform alone) and, filmed frame by frame while a build
//    step blocks the main thread, it keeps moving while a requestAnimationFrame light beside it stands still.
// 4. The first tries: "Black screen" shows nothing before the build is done, "Frozen lines" freezes inside every step.
// 5. Films wait for the page and for their section, and load one at a time. No layout shift at the handover.
// 6. The controls do what they say.
//
// Screenshots can't see inside a long task: Page.captureScreenshot waits for the main thread. Screencast frames come
// from the compositor and keep arriving, so a second DevTools client on the same tab films the boot. scripts/cdp.mjs
// doesn't pass events on, so this file finds the tab itself (the Chrome cdp.mjs started, by its profile folder).
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

async function attach(prefix) {
  for (const d of readdirSync(tmpdir()).filter(d => d.startsWith('skills-shoot-'))) {
    let port
    try { port = readFileSync(join(tmpdir(), d, 'DevToolsActivePort'), 'utf8').split('\n')[0] } catch { continue }
    try {
      const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      const t = tabs.find(t => t.type === 'page' && t.url.startsWith(prefix))
      if (!t) continue
      const ws = new WebSocket(t.webSocketDebuggerUrl)
      await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no })
      let id = 9e5
      const frames = [], send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }))
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Page.screencastFrame') { frames.push({ ts: m.params.metadata.timestamp * 1000, data: m.params.data }); send('Page.screencastFrameAck', { sessionId: m.params.sessionId }) } }
      return {
        frames,
        start: (w, h) => { frames.length = 0; send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: w, maxHeight: h, everyNthFrame: 1 }) },
        stop: () => send('Page.stopScreencast'),
        close: () => { try { ws.close() } catch {} },
      }
    } catch {}
  }
  return null
}

// The witness: a 4 px square in the top-left corner with a compositor opacity animation, injected by this check
// only. A screencast sends a frame only when something on screen changes, so without it a page that stands still
// inside a long task sends nothing at all. Its colour changes every run, so frames left over from the previous
// page (which had its own witness) are thrown away.
let run = 0
const COLORS = [[0, 255, 0], [0, 80, 255], [255, 0, 255], [0, 255, 255], [255, 255, 0]]
const WITNESS = c => `(() => { const add = () => { const s = document.createElement('style')
  s.textContent = '@keyframes __w{from{opacity:1}to{opacity:.7}}#__w{position:fixed;left:0;top:0;width:4px;height:4px;background:rgb(${c});z-index:2147483647;pointer-events:none;animation:__w .3s linear infinite alternate}'
  const d = document.createElement('div'); d.id = '__w'; document.documentElement.append(s, d) }
  if (document.documentElement) add(); else new MutationObserver((m, o) => { if (document.documentElement) { o.disconnect(); add() } }).observe(document, { childList: true }) })()`

// Decode the frames in the page and read, per frame: whether the run's witness is there, the light on the CSS bar
// (columns brighter than the red fill and the track, green above 110, and their centre), the peak of the JS light
// on its bar (red minus green), a checksum of the lockup, and its brightest pixel.
const READ = (frames, rects, vw, color) => `(async () => {
  const frames = ${JSON.stringify(frames)}, R = ${JSON.stringify(rects)}, C = ${JSON.stringify(color)}, out = []
  for (const f of frames) {
    const b = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + f.data)).blob())
    const c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d'); x.drawImage(b, 0, 0)
    const s = b.width / ${vw}, img = x.getImageData(0, 0, b.width, b.height).data, W = b.width
    const w0 = (Math.round(1.5 * s) * W + Math.round(1.5 * s)) * 4
    const mine = C.every((v, k) => v > 128 ? img[w0 + k] > 120 : img[w0 + k] < 100)
    const rows = r => { const y0 = Math.round(r.y * s) - 1, y1 = Math.round((r.y + r.h) * s) + 1, cols = []
      for (let px = Math.round(r.x * s); px < Math.round((r.x + r.w) * s); px++) { let best = [0, 0, 0]
        for (let y = y0; y <= y1; y++) { const i = (y * W + px) * 4; if (img[i + 1] > best[1] || img[i] - img[i + 1] > best[0] - best[1]) best = [img[i], img[i + 1], img[i + 2]] }
        cols.push(best) }
      return cols }
    let css = null, js = null
    if (R.bar) { const cols = rows(R.bar); let n = 0, sx = 0; cols.forEach((v, i) => { if (v[1] > 110) { n++; sx += i } }); css = { lit: n, cx: n ? Math.round(sx / n / s) : -1 } }
    if (R.js) { const cols = rows(R.js); let best = -1e9, at = -1; cols.forEach((v, i) => { if (v[0] - v[1] > best) { best = v[0] - v[1]; at = i } }); js = { x: Math.round(at / s), v: best } }
    let sum = 0, max = 0
    if (R.lock) for (let y = Math.round(R.lock.y * s); y < Math.round((R.lock.y + R.lock.h) * s); y++) for (let px = Math.round(R.lock.x * s); px < Math.round((R.lock.x + R.lock.w) * s); px++) {
      const i = (y * W + px) * 4, l = img[i] + img[i + 1] + img[i + 2]; sum += l; if (l > max) max = l }
    out.push({ t: f.t, mine, css, js, sum, max: max / 3 })
  }
  return out.filter(f => f.mine)
})()`

const SUMMARY = `JSON.parse(JSON.stringify({ ...window.__demo, origin: performance.timeOrigin, vw: innerWidth }))`
const within = (frames, a, b) => frames.filter(f => f.t > a && f.t < b)

async function film(page, wait, url, vw, vh, dsf) {
  const cast = await attach(url.split('?')[0])
  if (!cast) return null
  const color = COLORS[run++ % COLORS.length]
  await page.goto('about:blank')
  const { identifier } = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: WITNESS(color.join(',')) })
  cast.start(vw * dsf, vh * dsf)
  await wait(150)
  await page.goto(url)
  const early = await page.js(`(() => { const run = document.querySelector('#boot .b-run'), fill = document.querySelector('#boot .b-fill')
    return { keys: run ? [...new Set(run.getAnimations().flatMap(a => a.effect.getKeyframes().flatMap(k => Object.keys(k))))] : [],
      running: run ? run.getAnimations().length : 0, fill: fill ? getComputedStyle(fill).transitionProperty : '' } })()`)
  await page.until('window.__demo && __demo.done', 'the handover', 30000)
  cast.stop(); await wait(100)
  await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier })
  const d = await page.js(SUMMARY)
  const frames = cast.frames.map(f => ({ t: f.ts - d.origin, data: f.data }))
  cast.close()
  return { d, early, frames, color }
}

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]
  const phone = label === 'phone'
  const vw = phone ? 390 : 1440, vh = phone ? 844 : 900, dsf = phone ? 2 : 1

  // ---- 1 to 3: the honest boot, filmed (X-ray on, so the requestAnimationFrame light is there to compare) ----
  const A = await film(page, wait, base + '?xray=1', vw, vh, dsf)
  if (!A) { add('could attach a second DevTools client to film the boot', false, 'no skills-shoot-* Chrome showed this page'); return r }
  const { d, early } = A
  const S = d.steps, first = S[0]
  const read = await page.js(READ(within(A.frames, 0, S[S.length - 1].end + 20), d.rects, d.vw, A.color))
  const inStep = k => read.filter(f => f.t > S[k].start + 60 && f.t < S[k].end - 30)
  const f0 = inStep(0)
  add('the boot screen is on screen while the build blocks for the first time', f0.length >= 3 && f0.every(f => f.max > 45),
    `${f0.length} filmed frames inside "${first.label}" (${Math.round(first.start)} to ${Math.round(first.end)} ms), brightest lockup pixel ${Math.min(...f0.map(f => Math.round(f.max)))} of 255 or more`)
  add('its status line was painted by the first frame (Element Timing)', d.bootText != null && d.bootText < first.end, `painted at ${Math.round(d.bootText)} ms, first step ends at ${Math.round(first.end)} ms`)

  const ps = d.trace.map(t => t.p)
  add('the bar only grows', ps.every((p, i) => i === 0 || p >= ps[i - 1]) && ps[ps.length - 1] === 1, ps.map(p => p.toFixed(2)).join(' '))
  const labels = ['Cutting the timber', 'Building the cabin', 'Planting the forest', 'Lighting the rooms']
  add('the bar follows the real build steps, in order', S.length === 4 && S.every((s, i) => s.label === labels[i]) && S.every((s, i) => i === 0 || s.p > S[i - 1].p),
    S.map(s => `${s.label} at ${Math.round(s.p * 100)}%`).join(', '))
  add('it reaches 100% only once the build is done', d.trace.find(t => t.p === 1).t >= d.builtAt, `100% at ${Math.round(d.trace.find(t => t.p === 1).t)} ms, built at ${Math.round(d.builtAt)} ms`)
  add('each step is named and given a frame before it blocks', S.every(s => s.paintAt <= s.frameAt && s.frameAt <= s.start),
    S.map(s => `frame ${Math.round(s.frameAt - s.paintAt)} ms after the name, block ${Math.round(s.start - s.frameAt)} ms after the frame`).join('; '))
  const long = d.longtasks.filter(l => l.end - l.start >= 300)
  add('the build really blocks the main thread (long tasks of 300 ms or more)', long.length >= 4, long.map(l => Math.round(l.end - l.start) + ' ms').join(', '))
  add('the light animates transform only (compositor), the fill eases on transform', early.running === 1 && early.keys.filter(k => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)).every(k => k === 'transform') && early.fill === 'transform',
    `keyframes: ${early.keys.join(', ')} · fill transition: ${early.fill}`)

  // inside each long step: the CSS light should move, the requestAnimationFrame light should not
  const per = labels.map((l, k) => { const f = inStep(k), sig = new Set(f.map(x => x.css.lit + ':' + x.css.cx)), j = f.map(x => x.js.x), c = f.filter(x => x.css.lit).map(x => x.css.cx)
    return { l, n: f.length, states: sig.size, cssRange: c.length ? Math.max(...c) - Math.min(...c) : 0, jsRange: f.length ? Math.max(...j) - Math.min(...j) : 0 } })
  add('filmed inside every build step: the CSS light keeps moving', per.every(p => p.n >= 5 && p.states >= 3),
    per.map(p => `${p.l.split(' ').pop()}: ${p.n} frames, ${p.states} positions, centre moved ${p.cssRange}px`).join('; '))
  add('filmed inside every build step: the requestAnimationFrame light stands still', per.every(p => p.n >= 5 && p.jsRange <= 1),
    per.map(p => `${p.l.split(' ').pop()}: moved ${p.jsRange}px`).join('; '))

  // ---- 5: no layout shift, the boot clears, films queued ----
  add('no layout shift at the handover', d.cls < .1, `cumulative layout shift ${d.cls.toFixed(3)}`)
  await page.until('window.__demo.films.some(f => f.end)', 'the first film', 20000)
  const f1 = await page.js(SUMMARY)
  const started = f1.films.filter(f => f.start)
  add('films wait for the page: none starts before the queue opens, 3.5 s after ready', started.every(f => f.start >= f1.queueOpenAt) && Math.abs(f1.queueOpenAt - f1.readyAt - 3500) < 250,
    `ready ${Math.round(f1.readyAt)} ms, queue open ${Math.round(f1.queueOpenAt)} ms, first film at ${Math.round(started[0]?.start)} ms`)
  add('films wait for their section: at the top only the near one loads', started.length === 1 && f1.films.length === 3, `${started.map(f => f.name).join(', ')} started, ${f1.films.filter(f => !f.start).map(f => f.name).join(', ')} waiting`)
  await page.js('scrollTo(0, document.documentElement.scrollHeight)')
  await page.until('window.__demo.films.every(f => f.end)', 'every film', 20000)
  const f2 = await page.js(SUMMARY), byStart = [...f2.films].sort((a, b) => a.start - b.start)
  add('films load one at a time once their sections come near', byStart.every((f, i) => i === 0 || f.start >= byStart[i - 1].end - 1),
    byStart.map(f => `${f.name} ${(f.start / 1000).toFixed(1)} to ${(f.end / 1000).toFixed(1)} s`).join(', '))
  add('the boot screen is gone and the page scrolls', await page.js(`!document.getElementById('boot') && scrollY > 0`))

  // ---- 4: the first tries ----
  const B = await film(page, wait, base + '?mode=black', vw, vh, dsf)
  if (B) {
    const br = await page.js(READ(within(B.frames, 0, B.d.builtAt - 10).filter((f, i) => i % 2 === 0), B.d.rects, B.d.vw, B.color))
    add('first try, Black screen: nothing on screen before the build is done', br.length > 10 && br.every(f => f.max < 45),
      `${br.length} filmed frames before ${Math.round(B.d.builtAt)} ms, brightest lockup pixel ${Math.max(0, ...br.map(f => Math.round(f.max)))} of 255`)
  }
  const C = await film(page, wait, base + '?mode=lines', vw, vh, dsf)
  if (C) {
    const steps = C.d.steps, cr = await page.js(READ(within(C.frames, 0, steps[steps.length - 1].end), C.d.rects, C.d.vw, C.color))
    const at = k => cr.filter(f => f.t > steps[k].start + 60 && f.t < steps[k].end - 30).map(f => f.sum)
    const frozen = steps.map((s, k) => { const v = at(k); return v.length >= 5 && Math.max(...v) - Math.min(...v) <= v[0] * .002 })
    const jumps = steps.slice(1).map((s, k) => { const a = at(k).pop(), b = at(k + 1)[0]; return a && b ? Math.abs(b - a) > a * .005 : false })
    add('first try, Frozen lines: the drawing stands still inside every build step', frozen.every(Boolean), steps.map((s, k) => `${at(k).length} frames`).join(', '))
    add('first try, Frozen lines: then it jumps between steps', jumps.some(Boolean), jumps.map(j => j ? 'jump' : 'same').join(', '))
  }

  // ---- 6: controls ----
  await page.goto(base + '?slow=1')
  const slow = await page.js(`({ k: __demo.k, dur: getComputedStyle(document.querySelector('#boot .b-run')).animationDuration })`)
  await page.until('window.__demo.steps[0] && __demo.steps[0].end', 'the first slow step', 20000)
  const s0 = await page.js('__demo.steps[0].end - __demo.steps[0].start')
  add('Slow motion: the light takes 6.8 s a pass and every step four times as long', slow.k === 4 && slow.dur === '6.8s' && s0 >= 1750, `light ${slow.dur}, first step ${Math.round(s0)} ms`)
  await page.goto(base)
  await page.js(`document.getElementById('xray').click()`)
  const x = await page.js(`({ on: document.documentElement.classList.contains('xray') && document.getElementById('xray').getAttribute('aria-pressed') === 'true',
    js: !!document.querySelector('#boot .b-jsbar') && getComputedStyle(document.querySelector('#boot .b-x')).display !== 'none', q: location.search })`)
  add('X-ray shows the requestAnimationFrame light and keeps the setting for a replay', x.on && x.js && x.q.includes('xray'), x.q)
  await page.js(`window.__old = 1; document.getElementById('replay').click()`)
  await page.until('!window.__old && window.__demo && window.__demo.trace.length > 0', 'the replay', 20000)
  const back = await page.js(`({ boot: !!document.getElementById('boot') && !document.getElementById('boot').classList.contains('b-go'), x: document.documentElement.classList.contains('xray') })`)
  add('Replay reloads the page and the boot screen starts again', back.boot && back.x)
  await page.until('window.__demo && __demo.done', 'the replay handover', 30000)
  return r
}

export async function reduced({ page, wait }) {
  const s = await page.js(`(() => { const run = document.querySelector('#boot .b-run'); return { boot: !!document.getElementById('boot'),
    light: run ? getComputedStyle(run).animationName : 'gone', fill: document.querySelector('#boot .b-fill') ? getComputedStyle(document.querySelector('#boot .b-fill')).transitionDuration : 'gone' } })()`)
  await page.until('window.__demo && __demo.done', 'the handover', 30000)
  const e = await page.js(`({ steps: __demo.steps.length, last: __demo.trace[__demo.trace.length - 1].p, gone: !document.getElementById('boot'), still: __demo.still })`)
  return [
    { name: 'no moving light, no eased fill', ok: e.still && (s.light === 'none' || s.light === 'gone') && (s.fill === '0s' || s.fill === 'gone'), detail: `light ${s.light}, fill ${s.fill}` },
    { name: 'the count stays: every build step still reported, up to 100%', ok: e.steps === 4 && e.last === 1 },
    { name: 'the boot screen clears onto the composed page', ok: e.gone },
  ]
}
