#!/usr/bin/env node
// Scene Film: render a film from a page's own 3D, one frame at a time, through the page's view hook. Not in real time,
// so the film is the live scene exactly, whatever the machine is doing while it renders. Ferrow did this with
// tools/dusk-film.mjs for its last call. Headless Chrome over the DevTools protocol, Node 22 or later, ffmpeg.
//
//   node render-film.mjs --url http://localhost:8016/ --film film.json --out media/dusk.mp4 --poster
//   node render-film.mjs --url page.html --film film.json --test 0,3,6 --out stills/        stills at those seconds
//   node render-film.mjs --url page.html --stills 'a:{"eye":[7,1.7,22],"look":[-5,2.4,9],"fov":54,"s":0.8}' --out stills/
//
// What the page must expose (that is the whole contract):
//   window.__view(canvas, view)  draws the view into the canvas, filling its width x height in pixels, in the same task
//                                (or returns a promise). It must be a pure function of the view: same view, same pixels.
//   window.__ready = true        once the scene is built and the hook can draw.
// A view is { eye: [x, y, z], look: [x, y, z], fov, s, T } plus anything else the hook understands (Ferrow: dof).
//   eye, look, fov  the camera, in the scene's own units and degrees
//   s               the story position: the one number that sets the light (sun, sky, lamps, haze)
//   T               the page clock in seconds: what moves on its own (a fire, smoke, wind)
// The plan (film.json) is described in plan.mjs, next to this file.
//
// Options: --size 1920x1080 (the film, default) --dpr 2 (render at twice that, scale down with lanczos, default)
//          --crf 26 --post lens|none (default from the plan, else none) --poster (writes <out>.jpg: the film's own first
//          frame) --last (writes <out>-last.jpg) --setup "<js>" (run once before the first frame) --keep (keep the PNGs)
//          --timeout 900 (seconds) --gpu-off (no --use-angle=metal)
// Every way out closes Chrome (chrome-guard), and Chrome closes before the encode starts.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { frameCount, frameView, viewAt } from './plan.mjs'

const here = dirname(fileURLToPath(import.meta.url))
// In Sam's skills repo this goes through the repo's own scripts/cdp.mjs. Copied out of the repo, it uses the copy in lib/.
async function chrome(opts) {
  const repo = join(here, '..', '..', '..', '..', 'scripts', 'cdp.mjs')
  const { openChrome } = await import(pathToFileURL(existsSync(repo) ? repo : join(here, 'lib', 'cdp.mjs')).href)
  return openChrome(opts)
}

const CANVAS = '__scene_film'
const draw = (v, out) => `(async () => {
  const c = document.getElementById('${CANVAS}')
  await window.__view(c, ${JSON.stringify(v)})
  return ${out}
})()`
// Mean absolute difference of two draws, in levels of 255 (the hook drawn twice must give 0).
const SAME = (a, b) => `(async () => {
  const c = document.getElementById('${CANVAS}'), w = Math.min(c.width, 640), h = Math.round(w * c.height / c.width)
  const grab = async v => { await window.__view(c, v); const s = document.createElement('canvas'); s.width = w; s.height = h
    const x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, w, h); return x.getImageData(0, 0, w, h).data }
  const p = await grab(${JSON.stringify(a)}); await grab(${JSON.stringify(b)}); const q = await grab(${JSON.stringify(a)})
  let d = 0; for (let i = 0; i < p.length; i += 4) d += Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2])
  return d / (p.length / 4 * 3)
})()`

export async function renderFilm(o) {
  const plan = o.plan || (o.film ? JSON.parse(readFileSync(o.film, 'utf8')) : null)
  const [W, H] = (Array.isArray(o.size) ? o.size : String(o.size || '1920x1080').split('x')).map(Number)
  if (W % 2 || H % 2) throw Error(`--size must be even on both sides for H.264 (got ${W} x ${H})`)
  const dpr = Number(o.dpr || 2), crf = Number(o.crf || 26), log = o.quiet ? () => {} : console.log
  const post = o.post || plan?.post || 'none'
  const page = await chrome({ timeout: Number(o.timeout || 900) * 1000, args: process.platform === 'darwin' && !o.gpuOff ? ['--use-angle=metal'] : [] })
  const frames = o.keep ? resolve(String(o.keep === true ? mkdtempSync(join(tmpdir(), 'scene-film-')) : o.keep)) : mkdtempSync(join(tmpdir(), 'scene-film-'))
  mkdirSync(frames, { recursive: true })
  const result = { frames: 0, out: null }
  try {
    await page.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: false, screenWidth: W, screenHeight: H })
    await page.goto(o.url)
    // __ready, or a hook that has been there for 3 s on a page that never sets __ready
    const t0 = Date.now()
    await page.until(`typeof window.__view === 'function' && (window.__ready === true || (window.__ready === undefined && (window.__sfSeen ||= Date.now()) < Date.now() - 3000))`, 'window.__view and window.__ready', 120000)
    log(`page ready in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
    if (o.setup) await page.js(String(o.setup))
    // One canvas over the whole window: CSS size W x H, pixels W x H x dpr. A hook that sizes itself from its box and
    // devicePixelRatio (Ferrow's did) lands on the same pixels as one that reads canvas.width and height.
    await page.js(`(() => { let c = document.getElementById('${CANVAS}'); if (!c) { c = document.createElement('canvas'); c.id = '${CANVAS}'
      c.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:2147483647;pointer-events:none'; document.body.append(c) }
      c.width = ${W * dpr}; c.height = ${H * dpr}; return true })()`)

    const still = async (v, file) => {
      const url = await page.js(draw(v, `c.toDataURL('image/png')`))
      writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'))
    }
    // stills: named views, or plan times, as JPGs at the film's size
    const stills = []
    if (o.stills) for (const part of String(o.stills).split(';').map(x => x.trim()).filter(Boolean)) { const k = part.indexOf(':'); stills.push([part.slice(0, k), JSON.parse(part.slice(k + 1))]) }
    if (o.test && plan) for (const t of String(o.test).split(',').map(Number)) stills.push([`t${t.toFixed(2)}`, viewAt(plan, t)])
    if (stills.length) {
      const dir = resolve(String(o.out || 'stills')); mkdirSync(dir, { recursive: true })
      for (const [name, v] of stills) {
        const png = join(frames, name + '.png'); await still(v, png)
        spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', `scale=${W}:${H}:flags=lanczos`, '-q:v', '3', join(dir, name + '.jpg')])
        log('still ' + join(dir, name + '.jpg'))
      }
      page.close()
      return { stills: stills.map(([n]) => join(dir, n + '.jpg')) }
    }
    if (!plan) throw Error('--film plan.json is needed for a film (or --stills for stills)')

    const n = frameCount(plan), fps = plan.fps ?? 24
    // the first draw compiles every shader and uploads every texture: draw it once and throw it away
    await page.js(draw(frameView(plan, 0), 'true'))
    // the expensive gotcha, caught before 240 frames: the hook must be a pure function of the view
    const drift = await page.js(SAME(frameView(plan, 0), frameView(plan, Math.floor(n / 2))))
    result.drift = drift
    if (drift > 0.05) console.warn(`WARNING: frame 0 drawn twice differs by ${drift.toFixed(2)} of 255 on average. The hook is not a pure function of the view (a random number, a clock, or state left over from the last draw), so the film will not match the live scene.`)
    else log('hook is deterministic (frame 0 drawn twice: identical)')

    const tR = Date.now()
    for (let f = 0; f < n; f++) {
      await still(frameView(plan, f), join(frames, `f${String(f).padStart(5, '0')}.png`))
      if (f % fps === 0) log(`frame ${f} / ${n}`)
    }
    result.frames = n
    result.renderSeconds = (Date.now() - tR) / 1000
    if (page.errors.length) console.warn('page errors while rendering:\n  ' + [...new Set(page.errors)].join('\n  '))
  } finally {
    page.close()   // before the encode: Chrome has nothing left to do
  }

  const out = resolve(String(o.out || 'film.mp4'))
  mkdirSync(dirname(out), { recursive: true })
  // The lens Ferrow's film got after picks17: everything brighter than about two thirds blurred wide and screened back
  // over the frame (bloom), then a fine grain that moves every frame. At the film's own size (the blur scales with it).
  const sigma = (20 * W / 1920).toFixed(2)
  const POST = post === 'lens' ? `,format=gbrp,split[pb][ph];[ph]colorlevels=rimin=0.64:gimin=0.64:bimin=0.64,gblur=sigma=${sigma}[pl];[pb][pl]blend=all_mode=screen:all_opacity=0.7,noise=alls=6:allf=t` : ''
  // BT.709, limited range, converted and tagged: what every browser assumes for a video this size
  const graph = `[0]scale=${W}:${H}:flags=lanczos${POST},scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv`
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(plan.fps ?? 24), '-i', join(frames, 'f%05d.png'),
    '-filter_complex', graph, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', out], { stdio: 'inherit' })
  if (r.status) throw Error('ffmpeg failed')
  if (!o.keep) rmSync(frames, { recursive: true, force: true }); else log('frames kept in ' + frames)

  // the film's own frames, from the film (a poster made from the PNG is a slightly different picture, and jumps)
  const n = result.frames
  if (o.poster) spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-frames:v', '1', '-q:v', '3', out.replace(/\.\w+$/, '.jpg')])
  if (o.last) spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-vf', `select=eq(n\\,${n - 1})`, '-frames:v', '1', '-q:v', '3', out.replace(/\.\w+$/, '-last.jpg')])
  // check the film against the plan
  const probe = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,nb_read_frames,duration', '-of', 'json', out], { encoding: 'utf8' })
  const s = JSON.parse(probe.stdout).streams[0]
  Object.assign(result, { out, width: s.width, height: s.height, encoded: Number(s.nb_read_frames), duration: Number(s.duration), bytes: readFileSync(out).length })
  const ok = result.encoded === n && s.width === W && s.height === H
  log(`${ok ? 'film' : 'FILM DOES NOT MATCH THE PLAN'} ${out}: ${s.width} x ${s.height}, ${result.encoded} frames (plan ${n}), ${result.duration.toFixed(3)} s, ${(result.bytes / 1024).toFixed(0)} KB, rendered in ${result.renderSeconds.toFixed(1)} s`)
  if (!ok) throw Error('the encoded film does not match the plan')
  return result
}

// command line
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), o = {}
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) {
    const k = a[i].slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase()), v = a[i + 1]
    if (v === undefined || v.startsWith('--')) o[k] = true; else { o[k] = v; i++ }
  }
  if (!o.url) { console.error('usage: render-film.mjs --url <page> --film film.json --out film.mp4 [--size 1920x1080] [--dpr 2] [--poster]'); process.exit(1) }
  if (!/^\w+:/.test(o.url)) { const [p, q] = o.url.split('?'); o.url = pathToFileURL(resolve(p)).href + (q ? '?' + q : '') }
  renderFilm(o).then(() => process.exit(0), e => { console.error(e.message || e); process.exit(1) })
}
