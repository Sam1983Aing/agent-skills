#!/usr/bin/env node
// Start a new skill from the template.
//   node scripts/new-skill.mjs text frozen-letters "Frozen Letters"
//   (the folder must already exist, see EXTRACT.md step 3, unless you add --new-folder)
import { cpSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [category, name, title] = process.argv.slice(2).filter(a => !a.startsWith('--'))
if (!category || !/^[a-z0-9-]+$/.test(name || '') || !title) {
  console.error('Usage: node scripts/new-skill.mjs <category> <skill-name> "<Display Title>"   (skill-name in lowercase-with-hyphens)')
  process.exit(1)
}
// The folders are listed in EXTRACT.md step 3. A new one is allowed only on purpose, with --new-folder.
const folders = readdirSync('agent-skills').filter(f => statSync(join('agent-skills', f)).isDirectory())
if (!folders.includes(category) && !process.argv.includes('--new-folder')) {
  console.error(`No folder "${category}". The folders are: ${folders.join(', ')}.\nPick the one for the part of the page the skill changes (EXTRACT.md step 3), or add --new-folder if none fits.`)
  process.exit(1)
}
const dir = join('agent-skills', category, name)
if (existsSync(dir)) { console.error(dir + ' already exists'); process.exit(1) }
cpSync('templates/skill', dir, { recursive: true })
const fill = d => { for (const f of readdirSync(d)) { const p = join(d, f)
  if (statSync(p).isDirectory()) fill(p)
  else writeFileSync(p, readFileSync(p, 'utf8').replaceAll('__NAME__', name).replaceAll('__TITLE__', title)) } }
fill(dir)
console.log(`Created ${dir}. Next: build demo/index.html, then follow EXTRACT.md from step 4. List it in agent-skills/${category}/README.md and in the root README.`)
if (!folders.includes(category)) console.log(`agent-skills/${category} is a new folder: give it a README.md and a row in the root README's folder table.`)
