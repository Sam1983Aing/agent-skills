#!/usr/bin/env node
// Renders the demo's two films with the skill's own tool (scripts/render-film.mjs), from the demo's own page and its
// view hook, and inlines them into demo/src/film.js so the demo stays one file. From the repo root:
//   node agent-skills/3d/scene-film/demo/make-film.mjs
//   node scripts/bundle-demo.mjs agent-skills/3d/scene-film
// Plain: the frames as the hook draws them, so the film matches the live side frame for frame.
// Lens: the same plan with Ferrow's picks17 finish. Depth of field from the hook (focus on the porch, 8 and 6 px on a
// 1920 frame, as Ferrow's [12, 8, 6]), then bloom and grain from ffmpeg.
// Re-run it whenever the scene, the hook or film.json changes. The demo is bundled first (the tool opens demo/index.html).
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { renderFilm } from '../scripts/render-film.mjs'

const demo = dirname(fileURLToPath(import.meta.url))
const plan = JSON.parse(readFileSync(join(demo, 'film.json'), 'utf8'))
const url = pathToFileURL(join(demo, 'index.html')).href + '?film'   // ?film: only the hook, no live loop, no video
const SIZE = '960x540', DPR = 2, CRF = 26
const PORCH = [1, 1.2, 6.2]                                            // where the lens focuses: the porch, the glass behind it
const focus = eye => Math.hypot(eye[0] - PORCH[0], eye[1] - PORCH[1], eye[2] - PORCH[2])
const lens = { ...plan, post: 'lens', keys: plan.keys.map(k => ({ ...k, dof: [+focus(k.eye).toFixed(2), 8, 6] })) }

const tmp = mkdtempSync(join(tmpdir(), 'scene-film-demo-'))
const out = {}
try {
  for (const [name, p] of [['plain', plan], ['lens', lens]]) {
    const r = await renderFilm({ url, plan: p, out: join(tmp, name + '.mp4'), size: SIZE, dpr: DPR, crf: CRF, poster: name === 'plain' })
    out[name] = r
  }
  const b64 = f => readFileSync(f).toString('base64')
  const film = {
    plan, lensPlan: lens, fps: plan.fps, frames: out.plain.encoded, width: out.plain.width, height: out.plain.height,
    bytes: { plain: out.plain.bytes, lens: out.lens.bytes }, drift: out.plain.drift, renderSeconds: out.plain.renderSeconds,
    made: new Date().toISOString().slice(0, 10), tool: 'scripts/render-film.mjs', size: SIZE, dpr: DPR, crf: CRF,
    poster: 'data:image/jpeg;base64,' + b64(join(tmp, 'plain.jpg')),
    plain: 'data:video/mp4;base64,' + b64(join(tmp, 'plain.mp4')),
    lens: 'data:video/mp4;base64,' + b64(join(tmp, 'lens.mp4')),
  }
  const file = join(demo, 'src', 'film.js')
  writeFileSync(file, `// The demo's films, written by demo/make-film.mjs: the skill's own scripts/render-film.mjs run on this demo's page,\n` +
    `// through its view hook, ${film.made}. ${film.width} x ${film.height}, ${film.frames} frames at ${film.fps} fps, rendered at ${DPR}x, H.264 crf ${CRF}.\n` +
    `// Generated, do not edit by hand.\nexport default ${JSON.stringify(film)}\n`)
  console.log(`wrote demo/src/film.js: plain ${(film.bytes.plain / 1024).toFixed(0)} KB, lens ${(film.bytes.lens / 1024).toFixed(0)} KB, ${(readFileSync(file).length / 1024).toFixed(0)} KB as base64. Now: node scripts/bundle-demo.mjs agent-skills/3d/scene-film`)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
