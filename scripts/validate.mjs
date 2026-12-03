#!/usr/bin/env node
// Check every skill in agent-skills/<category>/<skill>/ against the folder contract (README.md, "What a skill folder holds").
//   node scripts/validate.mjs
// Static checks only. Drive the demo with scripts/check-demo.mjs before calling a skill done.
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import vm from 'node:vm'

const root = process.cwd()
const base = join(root, 'agent-skills')
const failures = []
const fail = (file, message) => failures.push(`${relative(root, file)}: ${message}`)
const read = file => existsSync(file) ? readFileSync(file, 'utf8') : (fail(file, 'missing'), '')
// Fonts by link are allowed (OFL webfonts), and three.js pinned to an exact version on unpkg (the 3D demos load it
// through an import map, see scripts/bundle-demo.mjs). Anything else remote makes the demo depend on someone else's server.
const REMOTE_OK = /^https:\/\/(fonts\.(googleapis|gstatic)\.com(\/|$)|unpkg\.com\/three@\d+\.\d+\.\d+\/)/

// Sam's writing rules, on prose only (code blocks and inline code are skipped).
function writing(file, text) {
  const prose = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
  prose.split('\n').forEach((line, i) => {
    if (line.includes('—')) fail(file, `line ${i + 1}: em dash`)
    if (/;\s/.test(line) && !/^\s*\|/.test(line)) fail(file, `line ${i + 1}: semicolon in prose`)
  })
}

function jpegSize(file) {
  const d = readFileSync(file)
  if (d[0] !== 0xff || d[1] !== 0xd8) return null
  let i = 2
  while (i + 9 < d.length) {
    if (d[i] !== 0xff) { i++; continue }
    const m = d[i + 1]
    if ([0xc0, 0xc1, 0xc2].includes(m)) return { h: d.readUInt16BE(i + 5), w: d.readUInt16BE(i + 7) }
    i += 2 + d.readUInt16BE(i + 2)
  }
  return null
}

const skills = existsSync(base) ? readdirSync(base).filter(c => statSync(join(base, c)).isDirectory())
  .flatMap(c => readdirSync(join(base, c)).filter(s => existsSync(join(base, c, s, 'SKILL.md'))).map(s => ({ c, s, dir: join(base, c, s) }))) : []
const readme = read(join(root, 'README.md'))

for (const { s, dir } of skills) {
  // SKILL.md: frontmatter with name and description only, the name matching the folder.
  const skillFile = join(dir, 'SKILL.md'), skill = read(skillFile)
  const fm = skill.match(/^---\n([\s\S]*?)\n---\n/)
  if (!fm) fail(skillFile, 'no frontmatter')
  else {
    const keys = [...fm[1].matchAll(/^([a-z_-]+):/gm)].map(m => m[1])
    if (keys.join() !== 'name,description') fail(skillFile, `frontmatter should hold name and description only, found ${keys.join(', ')}`)
    const name = fm[1].match(/^name:\s*(.+)$/m)?.[1].trim(), desc = fm[1].match(/^description:\s*(.+)$/m)?.[1].trim() ?? ''
    if (name !== s) fail(skillFile, `name "${name}" does not match the folder "${s}"`)
    if (desc.length < 80 || desc.length > 1024) fail(skillFile, `description is ${desc.length} characters (80 to 1024)`)
    if (!/\bUse (for|when|it)\b/.test(desc)) fail(skillFile, 'description should say when to use it ("Use for ..." or "Use when ...")')
  }
  if (skill.split('\n').length > 500) fail(skillFile, 'over 500 lines: move detail into references/')
  writing(skillFile, skill)

  // SOURCE.md: the way back to the page it came from.
  const source = read(join(dir, 'SOURCE.md'))
  if (source && !/\*\*Page:\*\*/.test(source)) fail(join(dir, 'SOURCE.md'), 'should name the page (**Page:**)')
  if (source && !/\*\*Code at:\*\*/.test(source)) fail(join(dir, 'SOURCE.md'), 'should say where the code is (**Code at:**, with a git tag)')
  writing(join(dir, 'SOURCE.md'), source)

  // agents/openai.yaml: how Codex lists it.
  const yaml = read(join(dir, 'agents', 'openai.yaml'))
  const short = yaml.match(/short_description:\s*"(.+)"/)?.[1] ?? ''
  if (yaml && (short.length < 25 || short.length > 64)) fail(join(dir, 'agents', 'openai.yaml'), `short_description is ${short.length} characters (25 to 64)`)
  if (yaml && !yaml.includes('$' + s)) fail(join(dir, 'agents', 'openai.yaml'), `default_prompt should call $${s}`)

  // demo/: a working page, its prompts and its preview.
  const html = read(join(dir, 'demo', 'index.html')), htmlFile = join(dir, 'demo', 'index.html')
  if (html) {
    if (!/^<!doctype html>/i.test(html)) fail(htmlFile, 'missing doctype')
    if (!/<html lang="/i.test(html)) fail(htmlFile, 'missing lang')
    if (!/<meta name="viewport"/i.test(html)) fail(htmlFile, 'missing viewport meta')
    if (!/<title>[^<]+<\/title>/i.test(html)) fail(htmlFile, 'missing title')
    if (!/<main[\s>]/i.test(html)) fail(htmlFile, 'missing <main>')
    if ((html.match(/<h1[\s>]/gi) || []).length !== 1) fail(htmlFile, 'expected exactly one h1')
    if (!/prefers-reduced-motion/.test(html)) fail(htmlFile, 'no reduced-motion fallback')
    if (/\/Users\/|file:\/\//.test(html)) fail(htmlFile, 'personal absolute path')
    if (/[\w.+-]+@[a-z][\w-]*\.[a-z]{2,}\b/i.test(html.replace(/https?:\/\/[^"'\s<>)]+/g, ''))) fail(htmlFile, 'email address')
    for (const [u] of html.matchAll(/https?:\/\/[^"'\s<>)]+/g)) if (!REMOTE_OK.test(u) && !u.startsWith('http://www.w3.org/')) fail(htmlFile, 'remote URL: ' + u)
    for (const [, attrs, code] of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (/type="importmap"/.test(attrs)) { try { JSON.parse(code) } catch (e) { fail(htmlFile, 'import map is not JSON: ' + e.message) } continue }
      if (/type="module"/.test(attrs)) {
        // A module can't go through vm.Script (import statements), so node --check it from a temporary .mjs.
        const tmp = join(mkdtempSync(join(tmpdir(), 'validate-')), 'inline.mjs')
        writeFileSync(tmp, code)
        const r = spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8' })
        if (r.status !== 0) fail(htmlFile, 'inline module syntax error: ' + (r.stderr.split('\n').find(l => /Error/.test(l)) || r.stderr.trim()))
        continue
      }
      try { new vm.Script(code) } catch (e) { fail(htmlFile, 'inline script syntax error: ' + e.message) }
    }
  }
  const promptFile = join(dir, 'demo', 'PROMPT.md'), prompt = read(promptFile)
  if (prompt) {
    for (const h of ['## Minimal prompt', '## Recreate the demo', '## Remix prompt']) if (!prompt.includes(h)) fail(promptFile, 'missing ' + h)
    if (!prompt.includes('$' + s)) fail(promptFile, `does not call $${s}`)
    if (prompt.split(/\s+/).length < 120) fail(promptFile, 'recipe too thin (under 120 words)')
    writing(promptFile, prompt)
  }
  const preview = join(dir, 'demo', 'preview.jpg')
  if (!existsSync(preview)) fail(preview, 'missing (node scripts/shoot.mjs <skill> --at <seconds>)')
  else {
    const size = jpegSize(preview)
    if (!size) fail(preview, 'not a JPEG')
    else if (size.w !== 1280 || size.h !== 720) fail(preview, `${size.w} x ${size.h}, expected 1280 x 720`)
    if (statSync(preview).size > 2e6) fail(preview, 'over 2 MB')
  }

  // Listed in the README gallery.
  if (!readme.includes(relative(root, skillFile))) fail(join(root, 'README.md'), `does not link ${relative(root, skillFile)}`)
}

// Folders: each has a README.md that lists its skills, and a row in the root README's folder table (EXTRACT.md step 3).
const folders = existsSync(base) ? readdirSync(base).filter(c => statSync(join(base, c)).isDirectory()) : []
for (const c of folders) {
  const file = join(base, c, 'README.md'), text = read(file)
  if (text) writing(file, text)
  for (const { s } of skills.filter(k => k.c === c)) if (text && !text.includes(`${s}/SKILL.md`)) fail(file, `does not link ${s}/SKILL.md`)
  if (!readme.includes(`(agent-skills/${c}/)`)) fail(join(root, 'README.md'), `no row for the folder ${c} (agent-skills/${c}/)`)
}

writing(join(root, 'README.md'), readme)
writing(join(root, 'EXTRACT.md'), read(join(root, 'EXTRACT.md')))
console.log(`${skills.length} skill(s) in ${folders.length} folders checked`)
if (failures.length) { console.log(failures.map(f => '  ' + f).join('\n')); process.exit(1) }
console.log('All good')
