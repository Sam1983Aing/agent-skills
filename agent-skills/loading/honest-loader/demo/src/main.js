// Honest Loader demo. The boot screen and its progress live in index.html (they must paint before any script).
// This module is the page's build, split into named steps that report to the boot screen (THE TECHNIQUE, part 4),
// then the handover and the film queue. Everything else is staging.
import { bakeTextures, buildCabin, buildForest, makeStage, light, frame } from './scene.js'

const D = window.__demo
D.moduleStart = performance.now()
window.__bootFiles()                                   // the build script runs, so every file it imports is in
const J = D.j                                          // JavaScript time: slow motion and recording pace

// ---- THE TECHNIQUE, part 4: name a step, give the browser one frame to paint the name, then do the work ----
// (the build runs in one go, so a name set without a frame never shows: the next paint is after the whole build)
function step(p, label) {
  window.__boot(p, label)
  const rec = { label, p, paintAt: performance.now() }
  D.steps.push(rec)
  return new Promise(done => requestAnimationFrame(() => { rec.frameAt = performance.now(); setTimeout(() => done(rec), 0) }))
}
// Demo only: each step is held to a fixed length with a plain busy loop after its real work, so the block looks the
// same on a fast laptop as on an old phone. A real page doesn't pad. Its build is just this slow.
const HOLD = { timber: .45, cabin: .6, forest: .65, light: .5 }
async function run(label, p, hold, work) {
  const rec = await step(p, label)
  rec.start = performance.now()
  const out = work()
  rec.work = performance.now() - rec.start
  const end = rec.start + hold * 1000 * J
  while (performance.now() < end) { /* the main thread is blocked, as a heavy build blocks it */ }
  rec.end = performance.now()
  logStep(rec)
  return out
}
function logStep(rec) {
  const li = document.createElement('li')
  li.innerHTML = `${rec.label} · <b>blocked ${Math.round(rec.end - rec.start)} ms</b> · real work ${Math.round(rec.work)} ms`
  document.querySelector('#boot .b-log')?.append(li)
}
const wait = ms => new Promise(r => setTimeout(r, ms))

// X-ray needs the boot screen's boxes for the checks (read before the first block)
const rect = s => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null }
D.rects = { bar: rect('#boot .b-bar'), js: rect('#boot .b-jsbar'), lock: rect('#boot .b-lock') }

// ---- the build: shares from how long each step takes (0.45, 0.6, 0.65, 0.5 s) over the 0.30 to 1.0 left after the files ----
const stage = makeStage(document.getElementById('gl'))
const tex = await run('Cutting the timber', .30, HOLD.timber, bakeTextures)
const cabin = await run('Building the cabin', .443, HOLD.cabin, () => buildCabin(tex))
const forest = await run('Planting the forest', .634, HOLD.forest, () => buildForest())
const stills = await run('Lighting the rooms', .841, HOLD.light, () => light(stage, tex, [cabin, forest]))
D.builtAt = performance.now()

// ---- the handover: 100 %, the mark inks, the screen clears. Every path clears it, even if something above throws. ----
window.__boot(1, 'Ready')
D.readyAt = performance.now()
await wait(350 * J)                                    // let the fill reach the end
window.__bootGo()
await wait(1150 * J)                                   // the mark inks and the word fills behind the scan
window.__bootDone()
await wait(820 * J)
D.done = true; D.doneAt2 = performance.now()

// the films: queued now, they load once the page is up (3.5 s after ready, as on Ferrow) and their section is near
document.querySelectorAll('.site').forEach((site, i) => {
  const img = site.querySelector('img'), chip = site.querySelector('.chip'), mb = Number(site.dataset.mb)
  img.src = stills[i]
  const f = { name: site.querySelector('h3').textContent, mb, queuedAt: performance.now() }
  D.films.push(f)
  const state = (t, q) => { chip.textContent = t; site.dataset.q = q }
  state('Stand-in from the 3D', `Film · ${mb} MB · waits for the page, then until its section is near`)
  window.__film(() => {
    f.start = performance.now(); state(`Loading the film · ${mb} MB`, `Film · loading ${mb} MB · one at a time`)
    // stand-in download: 150 ms per MB (the demo is one file, so there is no film to fetch)
    return wait(mb * 150 * J).then(() => { f.end = performance.now(); site.classList.add('is-on'); state('Film', `Film · loaded after ${((f.end - f.start) / 1000).toFixed(1)} s`) })
  }, site)
})
setTimeout(() => window.__filmsGo(), Math.max(0, D.readyAt + 3500 * J - performance.now()))

let rs = 0
addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { frame(stage, innerWidth, innerHeight); stage.renderer.render(stage.scene, stage.camera) }, 150) })
