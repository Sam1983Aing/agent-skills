#!/usr/bin/env node
// Build a one-file demo for a skill whose demo has sources (the 3D ones).
//   node scripts/bundle-demo.mjs agent-skills/3d/procedural-watch
// Reads <skill>/demo/src/index.html and bundles <skill>/demo/src/main.js with everything it imports (the watch from
// agent-skills/3d/procedural-watch/assets included) into one ES module. three.js stays outside the bundle and loads
// from a pinned CDN through an import map, so the demo is one file that opens by double-click (file:// refuses to
// import modules from disk, but an inline module importing from https is fine).
// The template marks where things go with <!-- importmap --> and <!-- bundle -->.
// Images imported from demo/src (.jpg, .png) are inlined as data URLs, so a demo keeps its pictures as plain files.
// Needs `npm install` once at the repo root (esbuild). The skills themselves need nothing installed.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'

export const THREE_VERSION = '0.180.0'   // the version Chronos was built and approved on
export const THREE_CDN = `https://unpkg.com/three@${THREE_VERSION}`

const dir = resolve(process.argv[2] || '.')
const src = join(dir, 'demo', 'src')
for (const f of ['index.html', 'main.js']) if (!existsSync(join(src, f))) { console.error(`No demo/src/${f} in ${dir}`); process.exit(1) }

const out = await build({
  entryPoints: [join(src, 'main.js')], bundle: true, format: 'esm', write: false, minify: false, legalComments: 'none',
  target: 'es2022', external: ['three', 'three/*'], loader: { '.json': 'json', '.glsl': 'text', '.jpg': 'dataurl', '.png': 'dataurl' }, logLevel: 'warning',
})
const code = out.outputFiles[0].text.replaceAll('</script', '<\\/script')
const importmap = `<script type="importmap">{"imports":{"three":"${THREE_CDN}/build/three.module.min.js","three/addons/":"${THREE_CDN}/examples/jsm/"}}</script>`
let html = readFileSync(join(src, 'index.html'), 'utf8')
if (!html.includes('<!-- importmap -->') || !html.includes('<!-- bundle -->')) { console.error('demo/src/index.html needs <!-- importmap --> and <!-- bundle -->'); process.exit(1) }
// Only a demo that imports three.js gets the import map.
const usesThree = /\bfrom\s*["']three(\/[^"']*)?["']/.test(code)
html = html.replace('<!-- importmap -->', usesThree ? importmap : '').replace('<!-- bundle -->', `<script type="module">\n${code}</script>`)
writeFileSync(join(dir, 'demo', 'index.html'), html)
console.log(`demo/index.html: ${(html.length / 1024).toFixed(0)} KB` + (usesThree ? ` (three.js r${THREE_VERSION.split('.')[1]} from ${THREE_CDN})` : ', no three.js'))
