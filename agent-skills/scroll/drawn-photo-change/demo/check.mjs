// Drawn Photo Change: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// 1. The WebGL canvas is there only during a change: hidden at rest (and not drawing), on while a change plays.
// 2. Mid-change the photo has gone to a dark sheet, and the white lines on it are the NEXT picture's edges: the drawn
//    frame correlates with a Sobel of the next photo far more than with a Sobel of the photo it leaves.
// 3. The warm nib rides the front: its column follows the progress (left to right, on the shader's front curve).
// 4. The colour wash ends exactly on the next photo, so the swap back to the real photo cannot pop.
// 5. The last picture is a live canvas: the drawing is of the live canvas, and the change ends on the live canvas.
// 6. The change runs backwards with the scroll: the same scroll position gives the same frame from either side.
// 7. The first try (cross-fade) uses no canvas. The controls do what they say.
// Pixels: __demo.probe(i0, u) renders a state and reads it back (readPixels). The reference pictures are drawn here
// with object-fit: cover into a 2D canvas, the way the page shows them. Screenshots compare what is on screen.

// settled: no clock playing, and the shown position has reached the one the scroll asks for now (read fresh, not the
// page's last target, which is a frame old right after a scrollTo)
const SETTLED = 'window.__demo && !__demo.clock && Math.abs(__demo.k - __demo.kOfScroll(scrollY)) < 1e-4'
async function load(page, url) {
  await page.goto(url)
  await page.until('window.__demo && __demo.warm', 'demo warmed', 30000)
  await page.js(HELP)
}
const go = async (page, k) => { await page.js(`scrollTo(0, __demo.scrollFor(${k}))`); await page.until(SETTLED, 'settled at ' + k, 8000); await page.js('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))') }
const shot = async page => (await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 })).data

// Pixel helpers, installed on the page by the check (not part of the demo).
const HELP = `window.__chk = (() => {
  // RGBA rows (top to bottom) box-averaged into S x S cells: r, g, b, luminance, all 0 to 1
  function grid(w, h, px, S) {
    const gw = Math.floor(w / S), gh = Math.floor(h / S), n = gw * gh, R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), L = new Float32Array(n)
    for (let y = 0; y < gh * S; y++) for (let x = 0; x < gw * S; x++) { const i = (y * w + x) * 4, c = Math.floor(y / S) * gw + Math.floor(x / S); R[c] += px[i]; G[c] += px[i + 1]; B[c] += px[i + 2] }
    const k = 1 / (255 * S * S); for (let c = 0; c < n; c++) { R[c] *= k; G[c] *= k; B[c] *= k; L[c] = .299 * R[c] + .587 * G[c] + .114 * B[c] }
    return { gw, gh, R, G, B, L }
  }
  const probe = (i0, u, S = 4) => { const p = __demo.probe(i0, u); return Object.assign(grid(p.w, p.h, p.px, S), { w: p.w, h: p.h }) }
  // a picture as the page shows it: object-fit: cover into a w x h box
  function picture(el, w, h, S = 4) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')
    const iw = el.naturalWidth || el.width, ih = el.naturalHeight || el.height, s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s
    x.drawImage(el, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, w, h)
    return grid(w, h, x.getImageData(0, 0, w, h).data, S)
  }
  function sobel(g) {
    const { gw, gh, L } = g, M = new Float32Array(gw * gh), at = (x, y) => L[Math.min(gh - 1, Math.max(0, y)) * gw + Math.min(gw - 1, Math.max(0, x))]
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)
      const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)
      M[y * gw + x] = Math.hypot(gx, gy)
    }
    return M
  }
  // Pearson correlation over the cells whose x is inside [x0, x1) of the width
  function corr(g, a, b, x0 = 0, x1 = 1) {
    let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0
    for (let y = 1; y < g.gh - 1; y++) for (let x = Math.ceil(x0 * g.gw) + 1; x < Math.floor(x1 * g.gw) - 1; x++) {
      const i = y * g.gw + x, p = a[i], q = b[i]; n++; sa += p; sb += q; saa += p * p; sbb += q * q; sab += p * q }
    const va = saa - sa * sa / n, vb = sbb - sb * sb / n
    return va > 0 && vb > 0 ? (sab - sa * sb / n) / Math.sqrt(va * vb) : 0
  }
  const mean = (g, A, x0 = 0, x1 = 1) => { let s = 0, n = 0; for (let y = 0; y < g.gh; y++) for (let x = Math.floor(x0 * g.gw); x < Math.floor(x1 * g.gw); x++) { s += A[y * g.gw + x]; n++ } return s / n }
  // the warm nib: per column, how much redder than its green and blue the frame is, averaged down the height
  function nibX(g) {
    let best = -1, bx = 0
    for (let x = 0; x < g.gw; x++) { let s = 0; for (let y = 0; y < g.gh; y++) { const i = y * g.gw + x; s += Math.max(0, g.R[i] - Math.max(g.G[i], g.B[i])) } if (s > best) { best = s; bx = x } }
    return (bx + .5) / g.gw
  }
  const diff = (a, b) => { let s = 0; for (let i = 0; i < a.L.length; i++) s += Math.abs(a.R[i] - b.R[i]) + Math.abs(a.G[i] - b.G[i]) + Math.abs(a.B[i] - b.B[i]); return s / (3 * a.L.length) }
  // two screenshots (base64 JPEG) of the view, compared: mean absolute difference, 0 to 1
  async function shots(a, b) {
    const im = async s => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + s; await i.decode(); return i }
    const [A, B] = await Promise.all([im(a), im(b)]), r = document.querySelector('.view').getBoundingClientRect(), dpr = A.naturalWidth / innerWidth
    const cut = i => { const c = document.createElement('canvas'), w = Math.round(r.width * dpr * .55), h = Math.round(r.height * dpr * .6); c.width = w; c.height = h
      c.getContext('2d').drawImage(i, Math.round((r.left + r.width * .4) * dpr), Math.round((r.top + r.height * .05) * dpr), w, h, 0, 0, w, h); return grid(w, h, c.getContext('2d').getImageData(0, 0, w, h).data, 4) }
    return diff(cut(A), cut(B))
  }
  const front = u => { const t = Math.min(1, Math.max(0, (u - .1) / .45)); return t * t * (3 - 2 * t) * 1.35 - .2 }
  const canvasOn = () => getComputedStyle(__demo.canvas).visibility === 'visible'
  return { grid, probe, picture, sobel, corr, mean, nibX, diff, shots, front, canvasOn }
})(); true`

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]

  // 1. The canvas only while a change plays: hidden while the 30 rests, on during the autoplay, hidden again at the 50.
  await load(page, base)
  const pre = await page.js(`({ on: __chk.canvasOn(), k: __demo.k, draws: __demo.draws, op: +getComputedStyle(__demo.pictures[0]).opacity })`)
  add('at rest before the change: the canvas is hidden and the photo itself shows', !pre.on && pre.k === 0 && pre.op === 1,
    `canvas ${pre.on ? 'on' : 'hidden'}, photo opacity ${pre.op}, ${pre.draws} draw (the hidden warm-up)`)
  await page.until('__demo.ready != null', 'autoplay', 5000)
  const t0 = await page.js('__demo.ready')
  const until = async s => { const now = await page.js('performance.now()'); if (t0 + s * 1000 > now) await wait(t0 + s * 1000 - now) }
  await until(.55)
  const mid1 = await page.js(`({ on: __chk.canvasOn(), u: __demo.u, d: __demo.draws })`)
  await wait(150)
  const mid2 = await page.js(`({ on: __chk.canvasOn(), u: __demo.u, d: __demo.draws })`)
  add('the first change plays on its own: the canvas is on and drawing', mid1.on && mid2.on && mid2.d > mid1.d && mid2.u > mid1.u,
    `u ${mid1.u.toFixed(2)} to ${mid2.u.toFixed(2)}, ${mid2.d - mid1.d} draws in 150 ms`)
  await page.until(SETTLED + ' && __demo.k === 1', 'autoplay done', 6000)
  const at1 = await page.js(`({ on: __chk.canvasOn(), y: scrollY, want: __demo.scrollFor(1), op: +getComputedStyle(__demo.pictures[1]).opacity, d: __demo.draws })`)
  await wait(600)
  const d2 = await page.js('__demo.draws')
  add('after it: the 50 rests, canvas hidden, no draws, the scroll moved to the 50', !at1.on && at1.op === 1 && d2 === at1.d && Math.abs(at1.y - at1.want) <= 2,
    `canvas ${at1.on ? 'on' : 'hidden'}, ${d2 - at1.d} draws in 600 ms, scroll ${at1.y} (the 50's rest ${at1.want})`)

  // 2. The dark sheet, and lines that are the next photo's edges.
  const draw = await page.js(`(() => { const C = __chk, P = __demo.pictures, g = C.probe(0, .5)
    const sB = C.sobel(C.picture(P[1], g.w, g.h)), sA = C.sobel(C.picture(P[0], g.w, g.h))
    return { b: C.corr(g, g.L, sB, 0, .95), a: C.corr(g, g.L, sA, 0, .95), lum: C.mean(g, g.L) } })()`)
  add('mid-change the lines are the next photo\'s edges, not the old one\'s', draw.b > .2 && draw.b > 3 * Math.max(draw.a, .05),
    `drawing vs Sobel of the next photo r = ${draw.b.toFixed(2)}, vs the photo it leaves r = ${draw.a.toFixed(2)}`)
  const sheet = await page.js(`(() => { const C = __chk, P = __demo.pictures, g = C.probe(0, .3), a = C.picture(P[0], g.w, g.h)
    return { ahead: C.mean(g, g.L, .6, 1), photo: C.mean(a, a.L, .6, 1), front: C.front(.3) } })()`)
  add('ahead of the front the photo has gone to a dark sheet', sheet.ahead < .16 && sheet.ahead < sheet.photo * .7 && draw.lum < .32,
    `mean luminance right of 0.6 at u 0.3: ${sheet.ahead.toFixed(3)} (the photo there ${sheet.photo.toFixed(3)}), whole frame at u 0.5: ${draw.lum.toFixed(3)}`)

  // 3. The nib on the front.
  const nib = await page.js(`(() => { const C = __chk; return [.26, .32, .38, .44].map(u => ({ u, x: C.nibX(C.probe(0, u)), f: C.front(u) })) })()`)
  const along = nib.every((n, i) => Math.abs(n.x - n.f) < .05 && (i === 0 || n.x > nib[i - 1].x))
  add('the warm nib rides the front, left to right with the progress', along, nib.map(n => `u ${n.u}: nib ${n.x.toFixed(2)} (front ${n.f.toFixed(2)})`).join(', '))

  // 4. The wash ends exactly on the next photo.
  const end = await page.js(`(() => { const C = __chk, g = C.probe(0, .9994); return C.diff(g, C.picture(__demo.pictures[1], g.w, g.h)) })()`)
  add('the colour wash ends on the next photo itself', end < .02, `last frame vs the photo: mean difference ${(end * 255).toFixed(1)} of 255`)

  // 5. The live canvas as the last picture.
  await go(page, 2.5)
  const live = await page.js(`(() => { const C = __chk, P = __demo.pictures, g = C.probe(2, .5)
    const sL = C.sobel(C.picture(P[3], g.w, g.h)), sA = C.sobel(C.picture(P[2], g.w, g.h)), e = C.probe(2, .9994)
    return { on: C.canvasOn(), b: C.corr(g, g.L, sL, 0, .95), a: C.corr(g, g.L, sA, 0, .95), end: C.diff(e, C.picture(P[3], e.w, e.h)) } })()`)
  add('into the live canvas: the drawing is of the live picture and ends on it', live.on && live.b > .2 && live.b > 3 * Math.max(live.a, .05) && live.end < .02,
    `drawing vs live canvas r = ${live.b.toFixed(2)} (vs the 80 ${live.a.toFixed(2)}), last frame vs live canvas ${(live.end * 255).toFixed(1)} of 255`)
  await go(page, 3)
  const rest3 = await page.js(`({ on: __chk.canvasOn(), d: __demo.draws, f: __demo.liveFrames })`)
  await wait(700)
  const rest3b = await page.js(`({ d: __demo.draws, f: __demo.liveFrames })`)
  add('at rest on the live picture: no canvas, no draws, the live picture keeps painting', !rest3.on && rest3.d === rest3b.d && rest3b.f - rest3.f > 10,
    `canvas ${rest3.on ? 'on' : 'hidden'}, ${rest3b.d - rest3.d} draws and ${rest3b.f - rest3.f} live frames in 700 ms`)

  // 6. Backwards with the scroll: the same position from below and from above shows the same frame.
  await go(page, 1)
  await go(page, 1.45)
  const down = { u: await page.js('__demo.u'), s: await shot(page) }
  await go(page, 2)
  await go(page, 1.45)
  const up = { u: await page.js('__demo.u'), s: await shot(page) }
  const same = await page.js(`__chk.shots(${JSON.stringify(down.s)}, ${JSON.stringify(up.s)})`)
  add('the change runs backwards with the scroll (same position, same frame)', Math.abs(down.u - up.u) < .002 && same < .01,
    `u ${down.u.toFixed(3)} going down, ${up.u.toFixed(3)} coming back up, screens differ by ${(same * 255).toFixed(2)} of 255`)

  // 7. The first try, and the controls.
  await load(page, base + '?mode=fade&auto=0')
  await go(page, .15)
  const f15 = await page.js(`({ on: __chk.canvasOn(), o: +getComputedStyle(__demo.pictures[1]).opacity })`)
  await go(page, .5)
  const f50 = await page.js(`({ on: __chk.canvasOn(), o: +getComputedStyle(__demo.pictures[1]).opacity })`)
  add('cross-fade (the first try): no canvas, the next photo fades over the one on show, squeezed into the middle', !f15.on && !f50.on && f15.o === 0 && f50.o > .4 && f50.o < .6,
    `next photo opacity ${f15.o} at u 0.15, ${f50.o.toFixed(2)} at u 0.5`)

  await load(page, base + '?auto=0')
  await page.js(`document.getElementById('xray').click()`)
  const x = await page.js(`({ p: document.getElementById('xray').getAttribute('aria-pressed'), strip: !document.getElementById('xr').hidden })`)
  add('X-ray turns on the parts view and the timeline', x.p === 'true' && x.strip)
  await page.js(`document.getElementById('slow').click()`)
  const p0 = await page.js('__demo.played')
  const tq = async s => { const now = await page.js('performance.now()'); if (p0 + s * 1000 > now) await wait(p0 + s * 1000 - now) }
  await tq(.9)
  const slow = await page.js('__demo.u')
  add('Slow motion replays the change four times slower', slow > .05 && slow < .2, `u ${slow.toFixed(2)} at 0.9 s (about 0.53 at full speed)`)
  return r
}

export async function reduced({ page, wait }) {
  const s = await page.js(`({ canvas: !!(window.__demo && __demo.canvas), k: __demo.k, op: +getComputedStyle(__demo.pictures[0]).opacity, webgl: [...document.querySelectorAll('canvas')].filter(c => c.className.includes('fx')).length })`)
  await page.js(`scrollTo(0, __demo.scrollFor(.5))`)
  await wait(400)
  const m = await page.js(`({ o: +getComputedStyle(__demo.pictures[1]).opacity, k: __demo.k })`)
  return [
    { name: 'no WebGL canvas, no autoplay: the 30 at rest', ok: !s.canvas && s.webgl === 0 && s.k === 0 && s.op === 1, detail: `k ${s.k}, photo opacity ${s.op}` },
    { name: 'the scroll cross-fades the photos instead', ok: m.o > .4 && m.o < .6 && Math.abs(m.k - .5) < .01, detail: `k ${m.k.toFixed(2)}, next photo opacity ${m.o.toFixed(2)}` },
  ]
}
