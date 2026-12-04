// Scene Film demo. Left: the scene drawn live through the view hook. Right: the film scripts/render-film.mjs drew
// offline through the same hook, from this very page (demo/make-film.mjs). The live side follows the film's clock and
// draws the film's frames, so on a fast machine the two are the same picture, frame for frame. The Slow machine burns
// 95 ms of main thread a frame: the live side misses frames, the film, decoded and shown off the main thread, doesn't.
// URL switches: ?film (only the hook, for the renderer), ?slow=1, ?xray=1, ?machine=slow, ?finish=lens, ?pace=5 (a
// recorder slowing the page five times: the film plays at a fifth and the busy work lasts five times longer).
import { buildScene } from './scene.js'
import { createView } from './view.js'
import { frameCount, viewAt } from '../../scripts/plan.mjs'
import PLAN from '../film.json'
import FILM from './film.js'

const q = new URLSearchParams(location.search)
const html = document.documentElement
const FILM_MODE = q.has('film')
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches
const PACE = Math.max(1, Number(q.get('pace')) || 1)
const BURN = 95          // ms of other work a slow machine does every frame
const HOLD = 1.2         // s on the last frame before the film starts again
const STILL_T = 4.6      // the composed still: the fire lit, the bulbs on, some blue left in the sky
const PHONE = 760        // Ferrow: the film at 760 px wide or less, the live 3D above

// ---- THE TECHNIQUE, part 2: the hook on window, for the renderer and for checks -----------------------------------
const built = buildScene()
const view = createView(built)
window.__view = view
window.__ready = true

const plan = FILM?.plan || PLAN, fps = plan.fps, frames = frameCount(plan), seconds = frames / fps
const D = window.__demo = {
  ready: null, plan, fps, frames, view, viewAt: t => viewAt(plan, t),
  live: { frame: -1, draws: 0, view: null }, film: { frame: -1, presented: 0, src: null }, xray: { diff: null },
  machine: q.get('machine') === 'slow' ? 'slow' : 'fast', finish: q.get('finish') === 'lens' ? 'lens' : 'plain', k: q.has('slow') ? 4 : 1, pace: PACE, still: STILL,
}
if (!FILM_MODE) start()
else html.classList.add('film-mode')

function start() {
  const $ = id => document.getElementById(id)
  const live = $('live'), video = $('film'), poster = $('poster'), lanes = $('lanes')
  const rate = () => 1 / (D.k * PACE)
  let xray = q.has('xray')
  html.classList.toggle('xray', xray)

  // ---- sizes: the live canvas at its box times the device ratio (2 at most), the lanes the same ---------------------
  const dpr = () => Math.min(2, devicePixelRatio || 1)
  let dirty = true
  const size = () => {
    const r = live.getBoundingClientRect(), w = Math.round(r.width * dpr()), h = Math.round(w * 9 / 16)
    if (live.width !== w || live.height !== h) { live.width = w; live.height = h; dirty = true }
    const lr = lanes.getBoundingClientRect(), lw = Math.round(lr.width * dpr()), lh = Math.round(lr.height * dpr())
    if (lanes.width !== lw || lanes.height !== lh) { lanes.width = lw; lanes.height = lh }
  }
  new ResizeObserver(size).observe(live); size()

  // ---- the film: inlined as a data URL, played from a blob URL (seeks are reliable on file://) ----------------------
  const urls = {}
  const urlOf = async which => FILM?.[which] ? (urls[which] ||= URL.createObjectURL(await (await fetch(FILM[which])).blob())) : null
  let hasFilm = false, holdUntil = null, loop = 0
  const filmSeen = new Set(), liveSeen = new Set()
  if (FILM?.poster) poster.src = FILM.poster
  if (!FILM) { $('nofilm').hidden = false; video.hidden = true }

  async function load(which, keep) {
    const url = await urlOf(which)
    if (!url) return false
    const t = video.currentTime, playing = hasFilm && !video.paused && !video.ended
    video.src = url; D.film.src = which
    await new Promise(r => video.addEventListener('loadeddata', r, { once: true }))
    video.playbackRate = rate()
    // no jump when it starts: show the film's own first frame, then hide the still under it (Ferrow, round seventeen)
    await seek(keep ? t : 0)
    poster.style.visibility = 'hidden'
    hasFilm = true
    if (playing) video.play().catch(() => {})
    return true
  }
  const seek = t => new Promise(r => { if (Math.abs(video.currentTime - t) < 1e-4 && t > 0) return r(); video.addEventListener('seeked', () => r(), { once: true }); video.currentTime = Math.max(t, .001) })

  // which film frame is on screen: the live side draws exactly that one
  const t0 = performance.now()
  const filmFrame = () => {
    if (hasFilm) return Math.min(frames - 1, Math.max(0, Math.floor(video.currentTime * fps + 1e-3)))
    const t = ((performance.now() - t0) / 1000 * rate()) % (seconds + HOLD)
    return Math.min(frames - 1, Math.floor(t * fps))
  }

  // film frames as the compositor presents them (presentedFrames counts the ones shown while the main thread was busy)
  // (rVFC runs on the main thread, so a busy page hears about them late, in a batch: the frames between two callbacks
  // were presented unless the video's own count says some were dropped)
  let lastF = 0, lastDrop = 0
  const fpsLog = []
  const onFrame = (now, md) => {
    video.requestVideoFrameCallback(onFrame)
    const f = Math.min(frames - 1, Math.round(md.mediaTime * fps)), drop = video.getVideoPlaybackQuality().droppedVideoFrames
    if (f < lastF) { filmSeen.clear(); liveSeen.clear(); lastF = -1 }
    for (let k = lastF + 1 + Math.max(0, drop - lastDrop); k <= f; k++) filmSeen.add(k)
    filmSeen.add(f); lastDrop = drop; lastF = f
    D.film.frame = f; D.film.presented = md.presentedFrames
    fpsLog.push([performance.now(), md.presentedFrames])
    if (xray) $('xr-film').textContent = readout(viewAt(plan, f / fps), f)
  }
  if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) video.requestVideoFrameCallback(onFrame)

  // ---- the live side ----------------------------------------------------------------------------------------------
  const liveLog = []
  let drawn = -1
  function drawLive(f) {
    const v = viewAt(plan, f / fps)
    view(live, v)
    drawn = f; liveSeen.add(f); D.live.frame = f; D.live.view = v; D.live.draws++
    liveLog.push(performance.now())
    if (xray) { $('xr-live').textContent = readout(v, f); diff() }
  }
  const fmt = a => a.map(x => x.toFixed(2).padStart(6)).join(' ')
  const readout = (v, f) => `eye ${fmt(v.eye)}\nlook ${fmt(v.look)}\nfov ${v.fov.toFixed(1)}   s ${v.s.toFixed(3)}   T ${v.T.toFixed(3)}\nframe ${f + 1} of ${frames}`

  // X-ray: live minus film, eight times, on a 160 x 90 grid
  const dc = $('diff').getContext('2d'), a = new OffscreenCanvas(160, 90), b = new OffscreenCanvas(160, 90)
  const ac = a.getContext('2d', { willReadFrequently: true }), bc = b.getContext('2d', { willReadFrequently: true })
  const diffs = []
  function diff() {
    if (!hasFilm || video.readyState < 2) return
    ac.drawImage(live, 0, 0, 160, 90); bc.drawImage(video, 0, 0, 160, 90)
    const p = ac.getImageData(0, 0, 160, 90), r = bc.getImageData(0, 0, 160, 90).data, d = p.data
    let sum = 0
    for (let i = 0; i < d.length; i += 4) {
      const e = (Math.abs(d[i] - r[i]) + Math.abs(d[i + 1] - r[i + 1]) + Math.abs(d[i + 2] - r[i + 2])) / 3
      sum += e; const v = Math.min(255, e * 8); d[i] = v; d[i + 1] = v * .3; d[i + 2] = v * .25; d[i + 3] = 255
    }
    dc.putImageData(p, 0, 0)
    diffs.push(sum / (d.length / 4)); if (diffs.length > 7) diffs.shift()
    const m = [...diffs].sort((x, y) => x - y)[diffs.length >> 1]
    D.xray.diff = m
    $('diff-rd').textContent = `live minus film, x8 · mean ${m.toFixed(1)} of 255`
  }

  // ---- the lanes: every film frame presented, every frame the live side drew, this time round -----------------------
  const lc = lanes.getContext('2d')
  function drawLanes(f) {
    const w = lanes.width, h = lanes.height, row = h / 2, tw = Math.max(1, w / frames - 1.2 * dpr())
    lc.clearRect(0, 0, w, h)
    lc.fillStyle = 'rgba(23,22,21,.16)'; lc.fillRect(0, row - 1, w, 1); lc.fillRect(0, h - 1, w, 1)
    lc.fillStyle = '#171615'; for (const k of filmSeen) lc.fillRect(k / frames * w, row * .2, tw, row * .62)
    lc.fillStyle = '#c8372d'; for (const k of liveSeen) lc.fillRect(k / frames * w, row * 1.2, tw, row * .62)
    lc.fillStyle = '#c8372d'; lc.fillRect((f + .5) / frames * w, 0, Math.max(1, dpr()), h)
  }
  // story marks under the lanes, where s crosses the scene's thresholds
  const marks = $('marks')
  const when = (k) => { for (let i = 0; i < frames; i++) if (viewAt(plan, i / fps).s >= k) return i; return frames - 1 }
  marks.innerHTML = [['Blue hour', 0], ['Fire lit', when(.24)], ['Bulbs on', when(.42)], ['Stars', when(.62)]]
    .map(([t, i]) => `<span style="left:${(i / frames * 100).toFixed(1)}%">${t}</span>`).join('')
  $('plate').textContent = `Ferrow 50 · ${seconds} s at ${fps} fps · ${frames} frames${FILM ? ` · ${FILM.width} × ${FILM.height}` : ''}`
  const phone = matchMedia(`(max-width: ${PHONE}px)`).matches
  D.mode = phone ? 'film' : 'live'   // what Ferrow would play in this window (the demo shows both)
  $('rule').textContent = `Ferrow's rule: the film at ${PHONE} px wide or less, the live 3D above. This window: ${phone ? 'the film' : 'live'}`

  // ---- readouts, twice a second -------------------------------------------------------------------------------------
  let lastRead = 0
  function readouts(now, f) {
    if (now - lastRead < 500) return
    lastRead = now
    const win = 1000 * PACE
    while (liveLog.length && liveLog[0] < now - win) liveLog.shift()
    while (fpsLog.length > 1 && fpsLog[0][0] < now - win) fpsLog.shift()
    const liveFps = liveLog.length, filmFps = fpsLog.length > 1 ? fpsLog[fpsLog.length - 1][1] - fpsLog[0][1] : 0
    let missL = 0, missF = 0
    for (let k = 0; k <= f; k++) { if (!liveSeen.has(k)) missL++; if (hasFilm && !filmSeen.has(k)) missF++ }
    D.live.fps = liveFps; D.film.fps = filmFps; D.live.missed = missL; D.film.missed = missF
    $('rd-live').textContent = `${liveFps} fps · ${missL} missed`
    $('rd-film').textContent = hasFilm ? `${filmFps} fps · ${missF} missed` : 'no film'
  }

  // ---- the loop -----------------------------------------------------------------------------------------------------
  let running = false
  function tick(now) {
    requestAnimationFrame(tick)
    if (holdUntil !== null && now >= holdUntil && !STILL) { holdUntil = null; restart() }
    const f = filmFrame()
    if (f !== drawn || dirty) { dirty = false; drawLive(f) }
    drawLanes(f); readouts(now, f)
    if (D.machine === 'slow') { const until = performance.now() + BURN * PACE; while (performance.now() < until) { /* the rest of a heavy page */ } }
  }
  video.addEventListener('ended', () => { holdUntil = performance.now() + HOLD * 1000 / rate() })
  function restart() {
    filmSeen.clear(); liveSeen.clear(); loop++; lastF = 0; filmSeen.add(0)
    if (hasFilm) { video.currentTime = 0; video.play().catch(() => {}) }
    D.ready = performance.now()
  }

  // ---- controls -----------------------------------------------------------------------------------------------------
  const NOTES = {
    base: 'Both sides come from one hook, __view(canvas, view): an eye, a look, a lens, the story position s that sets the light and the clock T that moves the fire. The film was rendered offline by the skill\'s scripts/render-film.mjs, one frame at a time, from this page.',
    slow: 'Slow machine: the page spends 95 ms of every frame on other work. The live side misses frames. The film doesn\'t, because a video is decoded and shown off the main thread.',
    lens: 'Lens: the film\'s own finish, as Ferrow\'s phones see it. Depth of field from the hook, which knows the depth, then bloom and grain from ffmpeg. The live side never pays for it.',
    xray: 'X-ray: the five numbers each side was drawn from, and live minus film, eight times, in the corner. Black is the same picture.',
  }
  let said = 'base'   // the note for the last switch pressed, so the panel stays short
  const notes = () => { $('notes').textContent = (NOTES[said] || NOTES.base).trim() }
  const press = () => {
    $('slow').setAttribute('aria-pressed', String(D.k > 1)); $('xray').setAttribute('aria-pressed', String(xray))
    document.querySelectorAll('[data-machine]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.machine === D.machine)))
    document.querySelectorAll('[data-finish]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.finish === D.finish)))
    notes()
  }
  $('replay').onclick = () => { holdUntil = null; if (!running) { running = true; requestAnimationFrame(tick) } restart() }
  $('slow').onclick = () => { D.k = D.k > 1 ? 1 : 4; video.playbackRate = rate(); press() }
  $('xray').onclick = () => { xray = !xray; html.classList.toggle('xray', xray); dirty = true; said = xray ? 'xray' : 'base'; press() }
  document.querySelectorAll('[data-machine]').forEach(b => { b.onclick = () => { D.machine = b.dataset.machine; said = D.machine === 'slow' ? 'slow' : 'base'; press() } })
  document.querySelectorAll('[data-finish]').forEach(b => { b.onclick = async () => { if (D.finish === b.dataset.finish) return; D.finish = b.dataset.finish; said = D.finish === 'lens' ? 'lens' : 'base'; press(); await load(D.finish, true); dirty = true } })
  said = D.machine === 'slow' ? 'slow' : D.finish === 'lens' ? 'lens' : xray ? 'xray' : 'base'
  press()

  // checks and recordings: hold both sides on one frame, then let go
  D.at = async t => {
    const f = Math.min(frames - 1, Math.max(0, Math.round(t * fps)))
    holdUntil = null
    if (hasFilm) { video.pause(); await seek((f + .25) / fps); await new Promise(r => { video.requestVideoFrameCallback(() => r()); setTimeout(r, 400) }) }
    drawLive(f)
    return f
  }
  D.play = () => { if (hasFilm) video.play().catch(() => {}) }
  D.replay = () => $('replay').click()

  // ---- go -------------------------------------------------------------------------------------------------------------
  ;(async () => {
    await document.fonts.ready
    const ok = await load(D.finish).catch(() => false)
    if (STILL) {                                    // reduced motion: one composed still on both sides, nothing running
      if (ok) await seek((Math.round(STILL_T * fps) + .25) / fps)
      drawLive(Math.round(STILL_T * fps)); drawLanes(Math.round(STILL_T * fps))
      D.ready = performance.now(); return
    }
    // warm up before the film starts: the first draw compiles every shader (about half a second here), and a film
    // already playing would leave the live side a second behind (27 frames missed on the first try)
    drawLive(0); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    filmSeen.clear(); liveSeen.clear(); filmSeen.add(0); liveSeen.add(0)
    if (ok) await video.play().catch(() => {})
    D.ready = performance.now()
    running = true
    requestAnimationFrame(tick)
  })()
}
