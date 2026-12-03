#!/usr/bin/env node
// Rewrite the skill listings from the skills themselves, so adding a skill never means editing tables by hand.
//   node scripts/gallery.mjs
// - README.md: the folder table and a section per folder that holds skills, between <!-- gallery --> and <!-- /gallery -->
// - agent-skills/<folder>/README.md: the folder's heading and opening paragraph stay, the table under them is rewritten
// Each row takes the title from agents/openai.yaml (display_name), the page from SOURCE.md (**Page:**, up to the first
// comma) and the line from the first sentence of the SKILL.md description. A skill still on the template is left out.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// The folders, in the order the README shows them. EXTRACT.md step 3 says what goes where.
const FOLDERS = [
  ['text', 'Text', 'Headlines, copy and type in motion'],
  ['3d', '3D', 'The 3D scene: light, camera moves, materials, transitions between products'],
  ['scroll', 'Scroll', 'How the page moves under the scroll: rests, pace, pinned passages'],
  ['ui', 'UI', 'Buttons, icons, cursors, the small things you hover'],
  ['sound', 'Sound', 'Sound that follows the page, off until the visitor turns it on'],
  ['loading', 'Loading', 'Loaders, intros and the handover to the page'],
]
const base = 'agent-skills'
const read = f => existsSync(f) ? readFileSync(f, 'utf8') : ''
const known = FOLDERS.map(f => f[0])
for (const d of readdirSync(base)) if (statSync(join(base, d)).isDirectory() && !known.includes(d)) {
  console.error(`agent-skills/${d} is not in FOLDERS in scripts/gallery.mjs. Add it there (EXTRACT.md step 3).`); process.exit(1)
}

function skillsIn(folder) {
  const dir = join(base, folder)
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(s => existsSync(join(dir, s, 'SKILL.md'))).map(s => {
    const p = join(dir, s), skill = read(join(p, 'SKILL.md'))
    const desc = (skill.match(/^description:\s*(.+)$/m)?.[1] || '').trim()
    if (!desc || desc.startsWith('What it makes')) return null
    const line = desc.match(/^.+?[.!?](?=\s|$)/)?.[0] || desc
    const title = read(join(p, 'agents', 'openai.yaml')).match(/display_name:\s*"([^"]+)"/)?.[1] || s
    const page = (read(join(p, 'SOURCE.md')).match(/^\*\*Page:\*\*\s*([^,\n]+)/m)?.[1] || '').trim()
    return { s, p, title, page, line }
  }).filter(Boolean).sort((a, b) => a.title.localeCompare(b.title))
}

const all = Object.fromEntries(FOLDERS.map(([f]) => [f, skillsIn(f)]))
const rowRoot = k => `| <img src="${k.p}/demo/preview.jpg" width="240" alt="${k.title} demo"> | **[${k.title}](${k.p}/SKILL.md)**<br>[demo](${k.p}/demo/index.html) · [source](${k.p}/SOURCE.md) | ${k.page} | ${k.line} |`
const rowFolder = k => `| <img src="${k.s}/demo/preview.jpg" width="200" alt="${k.title} demo"> | **[${k.title}](${k.s}/SKILL.md)**<br>[demo](${k.s}/demo/index.html) · [source](${k.s}/SOURCE.md) | ${k.page} | ${k.line} |`
const HEAD = '| | Skill | From the page | What it does |\n| --- | --- | --- | --- |'

// README.md
let readme = read('README.md')
const block = ['<!-- gallery -->', '## Folders', '', "Each folder is named after the part of the page its skills change, the word you'd look for.", '',
  '| Folder | What goes in it | Skills |', '| --- | --- | --- |',
  ...FOLDERS.map(([f, , what]) => `| [${f}](${base}/${f}/) | ${what} | ${all[f].length || 'coming'} |`),
  ...FOLDERS.filter(([f]) => all[f].length).flatMap(([f, title]) => ['', `## ${title}`, '', HEAD, ...all[f].map(rowRoot)]),
  '<!-- /gallery -->'].join('\n')
if (!readme.includes('<!-- gallery -->')) {
  // First run: the block replaces everything from "## Folders" up to "## What a skill is".
  const a = readme.indexOf('## Folders'), b = readme.indexOf('## What a skill is')
  if (a < 0 || b < 0) { console.error('README.md: no <!-- gallery --> block and no "## Folders" ... "## What a skill is" to replace'); process.exit(1) }
  readme = readme.slice(0, a) + block + '\n\n' + readme.slice(b)
} else readme = readme.replace(/<!-- gallery -->[\s\S]*?<!-- \/gallery -->/, block)
writeFileSync('README.md', readme)

// Folder READMEs: keep the heading and the first paragraph.
for (const [f, title, what] of FOLDERS) {
  const file = join(base, f, 'README.md'), old = read(file)
  const intro = old.split(/\n\n/).slice(0, 2).join('\n\n').trim() || `# ${title}\n\n${what}.`
  const body = all[f].length ? `${HEAD}\n${all[f].map(rowFolder).join('\n')}` : 'Nothing here yet.'
  writeFileSync(file, `${intro}\n\n${body}\n`)
}
console.log(FOLDERS.map(([f]) => `${f} ${all[f].length}`).join(', '))
