// Scroll Rests demo: Chronos's collection without the 3D. A tall page, one long hold with four rests, one edition each.
// Built into ../index.html with `node scripts/bundle-demo.mjs agent-skills/scroll/scroll-rests` (Lenis is bundled in).
import Lenis from 'lenis'
import { setupRests } from './rests.js'
import { splitDust, layDust } from './dust.js'

const root = document.documentElement
const q = new URLSearchParams(location.search)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const $ = s => document.querySelector(s)
const clamp01 = x => Math.max(0, Math.min(1, x))
const smooth = x => x * x * (3 - 2 * x)
const smoother = x => x * x * x * (x * (x * 6 - 15) + 10)
const ramp = (x, a, b) => clamp01((x - a) / (b - a))

const EDITIONS = [
  { id: 'midnight', label: 'Midnight' }, { id: 'glacier', label: 'Glacier' },
  { id: 'verde', label: 'Verde' }, { id: 'sable', label: 'Sable' },
]

// The page in vh of scroll (one vh = 1% of the window's height). The collection holds for 110 vh from A, as on
// Chronos, with its four rests where Chronos has them: 1 vh in, a third, two thirds, 1 vh before the end.
const A = 100, L = 110, B = A + L, END = 300
const REST_VH = [A + 1, A + L / 3, A + 2 * L / 3, B - 1]
const STAY = [1900, 1500, 1500, 1500]   // ms the story is up before the scroll lets go (the first waits on the headline too)

let H = innerHeight
const vh = () => H / 100
let slow = 1                            // time scale: Slow motion makes everything four times slower, the rests included
let restsOn = q.get('rests') !== 'off'
let xrayOn = false

history.scrollRestoration = 'manual'
const lenis = new Lenis({ duration: 1.5, smoothWheel: true, wheelMultiplier: .9, autoRaf: false })

/* ---------- The rests ---------- */
const events = [], trace = []
const log = e => { events.push(e); if (events.length > 600) events.shift(); if (e.type === 'catch') swallowed = 0; if (e.type === 'release') e.swallowed = swallowed }
// Wheel input that arrives while a rest holds is thrown away (Lenis calls preventDefault and ignores it). Counted here
// for the X-ray: Lenis emits 'virtual-scroll' before it checks whether it is stopped.
let swallowed = 0
lenis.on('virtual-scroll', ({ deltaY }) => { if (rests.holding && deltaY > 0) swallowed += deltaY })
let storyOn = -2   // which story is on screen (-1: none, between two editions)
const rests = setupRests({
  lenis,
  rests: () => REST_VH.map(v => v * vh()),
  ready: k => storyOn === k,             // the clock starts once that edition's story is the one on screen
  stay: STAY, most: 4200, catchVh: 10, rearmVh: 60, glide: .55,
  scale: () => slow,
  enabled: () => restsOn && !reduced,
  onEvent: log,
})

/* ---------- The page: copy blocks, the plate, the stories ---------- */
const track = $('#track'), platesEl = $('#plates')
platesEl.innerHTML = EDITIONS.map(e => `<div class="plate" data-ed="${e.id}"><i class="dial"></i><i class="mins"></i><i class="idx"></i>` +
  `<b class="brand">Chronos</b><span class="sub">${e.label}</span><i class="hand hand--h"></i><i class="hand hand--m"></i><i class="hand hand--s"></i><i class="cap"></i></div>`).join('') +
  '<div class="seamclip"><i class="seam"></i></div>'
const plates = [...platesEl.querySelectorAll('.plate')], seam = platesEl.querySelector('.seam')
const blocks = [...document.querySelectorAll('[data-block]')]
const [intro, collection, closing] = blocks
const stories = [...document.querySelectorAll('.story')]
const names = [...document.querySelectorAll('.name')]

function setIn(el, on) { if (el.classList.contains('is-in') !== on) el.classList.toggle('is-in', on) }

// Where the collection is along its rests, 0 to 3, fractional while it moves from one edition to the next. As on
// Chronos (collection.ts): the scroll sets where it should be, and it follows in time (exp(-dt * 2.6), about 0.4 s).
let pos = 0, started = false
function follow(s, dt) {
  const steps = clamp01((s - A) / L) * 3, n = Math.min(2, Math.floor(steps)), u = steps - n
  const target = n + smoother(clamp01((u - .14) / .72))
  if (!started || reduced) { pos = target; started = true } else pos += (target - pos) * (1 - Math.exp(-dt * 2.6 / slow))
}

const drawn = { on: '', clip: '', seam: '', names: '', ps: '' }
function drawPlates(s) {
  const i = Math.min(2, Math.floor(pos)), f = pos - i
  // The wipe runs from 5% to 90% of the way between two rests, so the slow tail of the follow never leaves a sliver of
  // the last edition at the plate's edge while a rest holds.
  const w = clamp01((f - .05) / .85), sweeping = w > 0 && w < 1, at = w >= 1 ? i + 1 : i
  const on = plates.map((_, j) => sweeping ? j === i || j === i + 1 : j === at)
  if (on.join() !== drawn.on) { drawn.on = on.join(); plates.forEach((p, j) => p.classList.toggle('is-on', on[j])) }
  const clip = sweeping ? `inset(0 0 0 ${((1 - w) * 100).toFixed(2)}%)` : ''
  if (clip !== drawn.clip) { drawn.clip = clip; plates.forEach((p, j) => { p.style.clipPath = sweeping && j === i + 1 ? clip : '' }) }
  const sm = sweeping ? `${smooth(Math.min(1, Math.min(w, 1 - w) * 6)).toFixed(3)}|${((1 - w) * 100).toFixed(2)}%` : '0|0%'
  if (sm !== drawn.seam) { drawn.seam = sm; const [o, x] = sm.split('|'); seam.style.opacity = o; seam.style.left = x }
  // The edition's name: one out, then the next in (Chronos main.ts).
  const lab = [0, 0, 0, 0]
  if (f > .002 && f < .998) { lab[i] = smooth(clamp01((.45 - f) / .2)); lab[i + 1] = smooth(clamp01((f - .55) / .2)) } else lab[Math.round(pos)] = 1
  const nm = lab.map(v => v.toFixed(3)).join()
  if (nm !== drawn.names) { drawn.names = nm; names.forEach((n, j) => { n.style.opacity = lab[j].toFixed(3) }) }
  const ps = (.9 + .1 * smooth(ramp(s, 30, A))).toFixed(4)
  if (ps !== drawn.ps) { drawn.ps = ps; platesEl.style.setProperty('--ps', ps) }
}

// Only the story of the edition on screen shows. The old one leaves as the sweep starts, the new one comes once the
// seam is past the middle (Chronos stories.ts: f < .28 and f > .6).
function storiesFrame(now) {
  let next = -1
  if (collection.classList.contains('is-in')) {
    const i = Math.min(2, Math.floor(pos)), f = pos - i
    next = f < .28 ? i : f > .6 ? i + 1 : -1
  }
  if (next === storyOn) return
  storyOn = next
  stories.forEach((st, j) => {
    const on = j === next
    if (on) layDust(st, .3)
    st.classList.toggle('is-cur', on)
    st.classList.toggle('dust-in', on)
  })
  log({ type: 'story', k: next, t: now, y: scrollY })
}

/* ---------- X-ray ---------- */
const xr = { y: $('#xrY'), ahead: $('#xrAhead'), eaten: $('#xrEaten'), v: $('#xrV'), phase: $('#xrPhase'), hold: $('#xrHold'), bar: $('#xrBar'), lenis: $('#xrLenis'), spark: $('#xrSpark') }
const sparkBuf = []
function layXray() {
  const catchPx = 10 * vh(), mark = parseFloat(getComputedStyle(root).getPropertyValue('--mark')) || .5
  $('#xrLines').innerHTML = REST_VH.map((r, j) => {
    const at = r * vh() + H * mark   // the rest line meets the scroll position line when scrollY = rest
    return `<div class="xr-zone" style="top:${(at - catchPx).toFixed(1)}px;height:${catchPx.toFixed(1)}px"><span>catch zone</span></div>` +
      `<div class="xr-rest" style="top:${at.toFixed(1)}px"><span>Rest ${j + 1} · ${EDITIONS[j].label} · ${r.toFixed(1)} vh</span></div>`
  }).join('')
}
function phase() {
  const st = rests.state
  if (reduced) return 'off (reduced motion)'
  if (!restsOn) return 'off (first try)'
  if (st.holding) return !st.arrived ? `caught, gliding to rest ${st.k + 1}` : !st.readyAt ? 'held, waiting for the story' : `held on rest ${st.k + 1}`
  if (rests.quiet) return "page's own jump: paused"
  if (lenis.isScrolling === 'native') return 'native scroll: never rests'
  if (lenis.isScrolling === 'smooth') return lenis.direction === 1 ? 'free, scrolling down' : 'scrolling up: never rests'
  return 'free'
}
function drawXray(now, y, speed) {
  xr.y.textContent = `${Math.round(y)} px · ${(y / vh()).toFixed(1)} vh`
  xr.ahead.textContent = `${Math.round(lenis.targetScroll - lenis.animatedScroll)} px`
  xr.eaten.textContent = rests.holding || swallowed ? `${Math.round(swallowed).toLocaleString('en')} px of wheel` : '0'
  xr.v.textContent = `${Math.round(Math.abs(speed)).toLocaleString('en')} px/s`
  xr.phase.textContent = phase()
  const st = rests.state
  let fill = 0
  if (st.holding && st.readyAt) { const t = now - st.readyAt; fill = t / st.stay; xr.hold.textContent = `story up ${(t / 1000).toFixed(2)} / ${(st.stay / 1000).toFixed(2)} s` }
  else if (st.holding) xr.hold.textContent = `${((now - st.since) / 1000).toFixed(2)} s, cap ${(st.most / 1000).toFixed(1)} s`
  else xr.hold.textContent = '-'
  xr.bar.style.width = `${(clamp01(fill) * 100).toFixed(1)}%`
  xr.lenis.textContent = [lenis.isScrolling || 'idle', lenis.isLocked && 'locked', lenis.isStopped && 'stopped'].filter(Boolean).join(' · ')
  // The speed over the last 4 s, with the holds shaded.
  const c = xr.spark, dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr) }
  const g = c.getContext('2d')
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h)
  const span = 4000 * slow, top = Math.max(4000, ...sparkBuf.map(p => Math.abs(p.v)))
  g.fillStyle = 'rgba(227,154,92,.16)'
  for (const p of sparkBuf) if (p.held) g.fillRect(w - (now - p.t) / span * w, 0, 2, h)
  g.beginPath()
  sparkBuf.forEach((p, j) => { const x = w - (now - p.t) / span * w, yy = h - 2 - Math.abs(p.v) / top * (h - 4); j ? g.lineTo(x, yy) : g.moveTo(x, yy) })
  g.strokeStyle = '#e39a5c'; g.lineWidth = 1.2; g.stroke()
}

/* ---------- The loop ---------- */
let lastT = 0, lastY = 0, speed = 0
function frame(now) {
  requestAnimationFrame(frame)
  lenis.raf(now)
  const dt = lastT ? Math.max(0, Math.min(.1, (now - lastT) / 1000)) : 0
  lastT = now
  const y = scrollY, s = y / vh()
  if (dt > 0) speed += ((y - lastY) / dt - speed) * (1 - Math.exp(-dt * 14))
  lastY = y
  setIn(intro, s < A - 40)
  setIn(collection, s > A - 4 && s < B + 6)
  setIn(closing, s > B + 30)
  follow(s, dt)
  drawPlates(s)
  storiesFrame(now)
  rests.frame(y, now)   // after the stories, so ready() sees this frame's story
  trace.push([Math.round(now), Math.round(y * 10) / 10, rests.holding ? rests.state.k : -1, storyOn])
  if (trace.length > 8000) trace.splice(0, 2000)
  sparkBuf.push({ t: now, v: speed, held: rests.holding })
  while (sparkBuf.length && now - sparkBuf[0].t > 4000 * slow) sparkBuf.shift()
  if (xrayOn) drawXray(now, y, speed)
}

/* ---------- Controls ---------- */
const note = $('#note')
const NOTES = {
  on: 'Rests on. A fast scroll down is caught 10 vh before each edition, glided onto it and held until its story has been up 1.5 s (1.9 s on the first). Going up, nothing stops.',
  off: 'Rests off, the first try. A fast wheel blows through the collection and the stories never get the time to come in.',
  reduced: 'Reduced motion: no rests and no glide. Each story is simply there when its edition is.',
}
const say = extra => { note.textContent = (reduced ? NOTES.reduced : restsOn ? NOTES.on : NOTES.off) + (extra || '') }
const slowBtn = $('#slow'), xrayBtn = $('#xray')
function setSlow(on) {
  slow = on ? 4 : 1
  root.style.setProperty('--k', String(slow))
  lenis.options.duration = 1.5 * slow
  slowBtn.setAttribute('aria-pressed', String(on))
}
function setXray(on) { xrayOn = on; root.classList.toggle('xray', on); xrayBtn.setAttribute('aria-pressed', String(on)); if (on) layXray() }
function setRests(on) { restsOn = on; if (!on) rests.reset(); document.querySelector(`input[name=rests][value=${on ? 'on' : 'off'}]`).checked = true; say() }
function replay() {
  rests.reset()   // let go if a rest is holding (a stopped Lenis ignores scrollTo without force), and every rest stops again
  lenis.scrollTo(0, { immediate: true, force: true })
  say(' Back at the top: scroll fast.')
}
$('#replay').addEventListener('click', replay)
slowBtn.addEventListener('click', () => setSlow(slowBtn.getAttribute('aria-pressed') !== 'true'))
xrayBtn.addEventListener('click', () => setXray(xrayBtn.getAttribute('aria-pressed') !== 'true'))
document.querySelectorAll('input[name=rests]').forEach(r => r.addEventListener('change', () => setRests(r.value === 'on')))
// The page's own jump (Chronos's chapter line and Reserve buttons): it glides past every rest without stopping.
$('#reserve').addEventListener('click', () => {
  rests.reset()
  rests.pause(3600 * slow)
  lenis.scrollTo((B + 50) * vh(), { duration: 3.2 * slow })
})
// Presets for links and recordings: ?rests=off&slow=1&xray=1, and ?tour for a fast wheel the page drives itself.
if (q.get('slow') === '1') setSlow(true)
if (q.get('xray') === '1') setXray(true)
setRests(restsOn)

function size() {
  H = innerHeight
  track.style.height = `${((END + 100) * vh()).toFixed(0)}px`
  if (xrayOn) layXray()
}
addEventListener('resize', () => { size(); stories.forEach(st => delete st.dataset.dust) })

// ?tour: a fast wheel down to the end, a breath, then back up (for previews and recordings with no input to give).
function tour() {
  let dir = 1, pauseUntil = performance.now() + 1000   // a second on the first screen first
  const id = setInterval(() => {
    const now = performance.now()
    if (now < pauseUntil) return
    if (dir === 1 && scrollY >= (END - 2) * vh()) { dir = -1; pauseUntil = now + 1200; return }
    if (dir === -1 && scrollY <= 1) { clearInterval(id); return }
    dispatchEvent(new WheelEvent('wheel', { deltaY: 240 * dir, cancelable: true, bubbles: true }))
  }, 30)
}

/* ---------- Start once the webfonts are in, so the story lines are measured in the right face ---------- */
const fonts = Promise.all(['400 1em Marcellus', '400 1em Manrope', '400 1em "DM Mono"'].map(f => document.fonts.load(f))).then(() => document.fonts.ready)
fonts.then(() => stories.forEach(st => delete st.dataset.dust)).catch(() => {})
Promise.race([fonts, new Promise(r => setTimeout(r, 2500))]).catch(() => {}).then(() => {
  stories.forEach(splitDust)
  size()
  lenis.resize()
  lenis.scrollTo(0, { immediate: true, force: true })
  root.classList.remove('pending')
  requestAnimationFrame(frame)
  window.__demo = window.__rests = {
    ready: performance.now(), lenis, rests, events, trace, REST_VH, STAY,
    restPx: () => REST_VH.map(v => v * vh()), vh,
    get slow() { return slow }, get pos() { return pos }, get storyOn() { return storyOn }, get on() { return restsOn && !reduced },
  }
  if (q.has('tour')) tour()
})
