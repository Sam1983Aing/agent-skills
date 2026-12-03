// The story's entrance: each line as one soft pass from left to right (the Line Pass from the frozen-letters skill,
// as Chronos's stories.ts uses it). Only here so the rest has something to wait for. The rests don't depend on it:
// any entrance works, as long as the page can say when it has started.

const DUST = { line: .16, sweep: .42, jitter: .07, out: .25 }
const seeded = s => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
const rnd = seeded(7)

/** Split a paragraph into words and letters. Screen readers get one plain copy (with data-sr in front, the name). */
export function splitDust(el) {
  const plain = el.textContent.replace(/\s+/g, ' ').trim()
  const vis = document.createElement('span'); vis.className = 'dust'; vis.setAttribute('aria-hidden', 'true')
  for (const part of plain.split(/(\s+)/)) {
    if (!part) continue
    if (/^\s+$/.test(part)) { vis.append(' '); continue }
    const w = document.createElement('span'); w.className = 'dw'
    for (const ch of part) {
      const c = document.createElement('span'); c.className = 'dc'; c.textContent = ch
      c.style.setProperty('--do', `${(rnd() * DUST.out).toFixed(2)}s`)
      c.dataset.r = rnd().toFixed(3)
      w.append(c)
    }
    vis.append(w)
  }
  const sr = document.createElement('span'); sr.className = 'sr'
  sr.textContent = el.dataset.sr ? `${el.dataset.sr} ${plain}` : plain
  el.replaceChildren(vis, sr)
  el.classList.add('is-dusted')
}

/** Each letter's moment: its line's start plus its place along the line, from layout. Returns the number of lines. */
export function layDust(el, start) {
  const key = `${innerWidth}x${innerHeight}|${start}`
  if (el.dataset.dust === key) return Number(el.dataset.lines)
  const lines = []
  let top = -Infinity
  for (const w of el.querySelectorAll('.dw')) {
    if (w.offsetTop > top + w.offsetHeight / 2) { lines.push([]); top = w.offsetTop }
    lines[lines.length - 1].push({ w, x: w.offsetLeft })
  }
  lines.forEach((row, n) => {
    const l = row[0].x, last = row[row.length - 1], span = Math.max(1, last.x + last.w.offsetWidth - l)
    const at = start + n * DUST.line
    for (const { w, x } of row) {
      w.style.setProperty('--wl', `${(at + (x - l) / span * DUST.sweep).toFixed(2)}s`)
      let cx = x
      for (const c of w.querySelectorAll('.dc')) {
        c.style.setProperty('--dl', `${(at + (cx - l) / span * DUST.sweep + Number(c.dataset.r) * DUST.jitter).toFixed(2)}s`)
        cx += c.offsetWidth
      }
    }
  })
  el.dataset.dust = key
  el.dataset.lines = String(lines.length)
  return lines.length
}
