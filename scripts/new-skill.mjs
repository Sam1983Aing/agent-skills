#!/usr/bin/env node
// Start a new skill from the template.
//   node scripts/new-skill.mjs web-design frozen-letters "Frozen Letters"
import { cpSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [category, name, title] = process.argv.slice(2)
if (!category || !/^[a-z0-9-]+$/.test(name || '') || !title) {
  console.error('Usage: node scripts/new-skill.mjs <category> <skill-name> "<Display Title>"   (skill-name in lowercase-with-hyphens)')
  process.exit(1)
}
const dir = join('agent-skills', category, name)
if (existsSync(dir)) { console.error(dir + ' already exists'); process.exit(1) }
cpSync('templates/skill', dir, { recursive: true })
const fill = d => { for (const f of readdirSync(d)) { const p = join(d, f)
  if (statSync(p).isDirectory()) fill(p)
  else writeFileSync(p, readFileSync(p, 'utf8').replaceAll('__NAME__', name).replaceAll('__TITLE__', title)) } }
fill(dir)
console.log(`Created ${dir}. Next: build demo/index.html, then follow EXTRACT.md from step 4.`)
