#!/usr/bin/env node
// Render the demo's soundtrack for a scripted take, offline, so a recorded clip gets the exact sound under it.
// The page's own state builder walks the same plan on a virtual clock (60 states a second), and the same score and
// costume render that stream through an OfflineAudioContext. No real-time wait, no audio device, the same file every
// time. This is the demo's version of Chronos' tools/c-sound.mjs, which logged the states during the take instead.
//
//   node agent-skills/sound/scroll-soundtrack/scripts/sound-take.mjs --press 0.5 --tour 1.0 --seconds 14 --out take.wav
//   options:
//     --video clip.mp4         also lay the sound under a clip (writes clip-sound.mp4 beside it, or --mux out.mp4)
//     --scroll "0:0; 2:0; 4:150vh; 6:150vh"   a plan of its own instead of the tour. seconds:scroll, eased in and out
//                              between keys like the recorders. A plain number is pixels at --size, "vh" is viewport heights
//     --press S                when the Sound switch is pressed in the clip (0: on from the first frame)
//     --stacked                the first try, both layers without ducking
//     --size 1280x720          the clip's viewport
//     --lufs -16               normalize the loudness (social clips), single pass. Without it the level is the page's own
// Times count from the demo's start (window.__demo.ready), the same zero scripts/shoot.mjs uses.
// Headless Chrome goes through scripts/cdp.mjs, which closes it on every way out.
import { writeFileSync, mkdirSync, renameSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { openChrome } from '../../../../scripts/cdp.mjs'

const argv = process.argv.slice(2)
const opt = (name, fallback) => { const i = argv.indexOf('--' + name); return i < 0 ? fallback : (argv[i + 1] ?? true) }
const seconds = Number(opt('seconds', 14)), press = Number(opt('press', 0)), tour = opt('tour', null) === null ? null : Number(opt('tour'))
const [W, H] = String(opt('size', '1280x720')).split('x').map(Number)
const out = resolve(String(opt('out', 'take.wav')))
const plan = opt('scroll', null) && String(opt('scroll')).split(';').map(s => s.trim()).filter(Boolean).map(k => {
  const [t, v] = k.split(':').map(x => x.trim())
  return [Number(t), v.endsWith('vh') ? parseFloat(v) : parseFloat(v) / H * 100]
})
const demo = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '..', 'demo', 'index.html')).href

const page = await openChrome({ timeout: 120000 })
let take
try {
  await page.viewport(W, H)
  await page.goto(demo + '?mute=1&xray=0')
  await page.until('!!window.__demo', 'demo started')
  take = await page.js(`(async () => {
    const D = window.__demo
    const S = D.simulate(${JSON.stringify({ seconds, tour, plan })})
    const buf = await D.render(S, { seconds: ${seconds}, on: ${press}, ducking: ${!argv.includes('--stacked')} })
    const events = S.filter(s => s.events.length && s.t >= ${press}).map(s => s.t.toFixed(2) + ' ' + s.events.join(','))
    return { wav: D.wav(buf), events }
  })()`)
} finally { page.close() }

mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, Buffer.from(take.wav, 'base64'))
const lufs = opt('lufs', null)
if (lufs !== null) {
  const tmp = out.replace(/\.wav$/i, '') + '.raw.wav'
  renameSync(out, tmp)
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-af', `loudnorm=I=${lufs}:TP=-1.5:LRA=11,aresample=48000`, '-c:a', 'pcm_s16le', out], { stdio: 'inherit' })
  if (r.status !== 0) { renameSync(tmp, out); console.error('loudnorm failed, kept the page level') } else rmSync(tmp, { force: true })
}
console.log(`wrote ${out}: ${seconds} s, switch pressed at ${press} s${tour != null ? `, tour from ${tour} s` : ''}`)
console.log('  events heard: ' + (take.events.join(' | ') || 'none'))

const video = opt('video', null)
if (video) {
  const mux = resolve(String(opt('mux', String(video).replace(/\.mp4$/i, '-sound.mp4'))))
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', resolve(String(video)), '-i', out, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', mux], { stdio: 'inherit' })
  console.log(r.status === 0 ? `wrote ${mux}` : 'mux failed')
}
