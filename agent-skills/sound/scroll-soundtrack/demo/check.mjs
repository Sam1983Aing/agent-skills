// Scroll Soundtrack: the mechanism, measured (run by scripts/check-demo.mjs).
// Offline (desktop only, the engine is the same at every size): scripted state streams rendered through an
// OfflineAudioContext with the demo's own score and costume, then measured in the samples.
//   1. The beat runs at 5 Hz while the watch runs, stops dead while it is frozen, and comes back muffled as the heart.
//   2. Every event gets its accent, on time. A fast pass over seven marks gives one click, a slow one seven.
//   3. Ducking: under each accent the beat drops to about 40 percent and comes back over 1.6 s. Stacked (the first
//      combination) does not move.
// Live (desktop and phone), silent with ?mute=1:
//   4. Nothing can sound before the first click (no AudioContext exists), the score still runs for the X-ray.
//   5. A real click starts the AudioContext, its clock advances while the page scrolls, the scroll plays the burst and
//      the arrival bell, a second click fades out and stops the clock.

// Counts AudioContexts the page makes, from before any of its scripts run. A second copy (the phone pass) steps aside.
const HOOK = `(() => { if (window.__acMade != null || !window.AudioContext) return; window.__acMade = 0
  const AC = window.AudioContext; window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__acMade++ } } })()`

// Runs in the page. Helpers to build a stream, render it, and read it back.
const LIB = `
  const D = window.__demo, fps = 60
  const stream = (secs, f) => { const out = []; for (let i = 0; i <= Math.round(secs * fps); i++) { const t = i / fps; out.push({ t, v: 0, tick: 0, heart: 0, events: [], ...f(t) }) } return out }
  const ev = (S, t, e) => S[Math.round(t * fps)].events.push(e)
  const mono = buf => { const L = buf.getChannelData(0), R = buf.getChannelData(1), m = new Float32Array(L.length); for (let i = 0; i < L.length; i++) m[i] = (L[i] + R[i]) / 2; return m }
  const diff = x => { const y = new Float32Array(x.length); for (let i = 1; i < x.length; i++) y[i] = x[i] - x[i - 1]; return y }   // tilts toward the click
  const rms = (x, sr, a, b) => { let s = 0, n = 0; for (let i = Math.max(0, Math.floor(a * sr)); i < Math.min(x.length, Math.floor(b * sr)); i++) { s += x[i] * x[i]; n++ } return Math.sqrt(s / Math.max(1, n)) }
  const peak = (x, sr, a, b) => { let p = 0; for (let i = Math.max(0, Math.floor(a * sr)); i < Math.min(x.length, Math.floor(b * sr)); i++) p = Math.max(p, Math.abs(x[i])); return p }
  // Onsets: a 5 ms RMS envelope crossing up through a threshold, at least 90 ms apart.
  const onsets = (x, sr, a, b, thr) => { const hop = Math.round(sr * .0025), win = Math.round(sr * .005), out = []; let was = false, lastAt = -1
    for (let i = Math.floor(a * sr); i + win < Math.min(x.length, b * sr); i += hop) { let s = 0; for (let j = i; j < i + win; j++) s += x[j] * x[j]; const e = Math.sqrt(s / win)
      const t = i / sr; if (e > thr && !was && t - lastAt > .09) { out.push(t); lastAt = t } was = e > thr } return out }
  const envMax = (x, sr, a, b) => { let m = 0; const win = Math.round(sr * .005); for (let i = Math.floor(a * sr); i + win < Math.min(x.length, b * sr); i += win) { let s = 0; for (let j = i; j < i + win; j++) s += x[j] * x[j]; m = Math.max(m, Math.sqrt(s / win)) } return m }
  const median = a => { const s = [...a].sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : NaN }
`

const BEAT = `(async () => { ${LIB}
  // 0 to 3 s the watch runs, 3 to 6 s it is frozen, 6 to 8.5 s the heart.
  const S = stream(8.5, t => ({ tick: t < 3 ? 1 : 0, heart: t >= 6 ? 1 : 0 }))
  const buf = await D.render(S, { seconds: 9, solo: 'beat' }), sr = buf.sampleRate, x = mono(buf), y = diff(x)
  const thrRun = .3 * envMax(y, sr, .5, 2.9)
  const run = onsets(y, sr, .1, 2.95, thrRun), gaps = run.slice(1).map((t, i) => t - run[i])
  const frozen = onsets(y, sr, 3.3, 5.95, thrRun)
  const quiet = rms(x, sr, 4.2, 5.95) / rms(x, sr, .5, 2.9)
  const thrHeart = .3 * envMax(y, sr, 6.4, 8.4)
  const heart = onsets(y, sr, 6.1, 8.45, thrHeart), hgaps = heart.slice(1).map((t, i) => t - heart[i])
  // Brightness: how much of a beat's energy survives the tilt toward high frequencies. The heart is the same tick low-passed.
  const bright = (a, b) => rms(y, sr, a, b) / rms(x, sr, a, b)
  return { run: run.length, gap: median(gaps), spread: Math.max(...gaps) - Math.min(...gaps), frozen: frozen.length, quiet, heart: heart.length, hgap: median(hgaps),
    tickBright: bright(.5, 2.9), heartBright: bright(6.5, 8.4), first: run[0] }
})()`

const ACCENTS = `(async () => { ${LIB}
  const at = [['burst', 1], ['arrive:balance', 3.5], ['arrive:an-plate', 6], ['edition', 7.5], ['arrive:reserve', 10]]
  const S = stream(12.5, () => ({})); for (const [e, t] of at) ev(S, t, e)
  const buf = await D.render(S, { seconds: 12.5, solo: 'accents' }), sr = buf.sampleRate, x = mono(buf)
  const each = at.map(([e, t]) => {
    const p = peak(x, sr, t, t + .9), before = peak(x, sr, t - .35, t - .02)
    let on = null; for (let i = Math.floor((t - .02) * sr); i < (t + .9) * sr; i++) if (Math.abs(x[i]) > .2 * p) { on = i / sr - t; break }
    return { e, rise: before > 0 ? p / before : 999, delay: on, peak: p }
  })
  // A fast pass over seven layers (all inside 50 ms, two to a frame), then a slow one (0.2 s apart).
  const L = ['back', 'plate', 'train', 'bridges', 'dial', 'hands', 'crystal']
  const S2 = stream(5, () => ({})); L.forEach((l, k) => ev(S2, 1 + Math.floor(k / 2) / fps, 'arrive:an-' + l)); L.forEach((l, k) => ev(S2, 3 + k * .2, 'arrive:an-' + l))
  const b2 = await D.render(S2, { seconds: 5, solo: 'accents' }), y2 = diff(mono(b2)), thr = .3 * envMax(y2, sr, .9, 4.6)
  return { each, fast: onsets(y2, sr, .9, 2.2, thr).length, slow: onsets(y2, sr, 2.9, 4.6, thr).length }
})()`

const DUCK = `(async () => { ${LIB}
  const levels = async ducking => {
    const S = stream(9, () => ({ tick: 1 })); ev(S, 3, 'arrive:balance'); ev(S, 6, 'arrive:collection')
    const buf = await D.render(S, { seconds: 9.5, solo: 'beat', ducking }), sr = buf.sampleRate, y = diff(mono(buf))
    const lv = []; for (let k = 0; k * .2 < 9; k++) lv.push(rms(y, sr, k * .2, k * .2 + .03))
    // Tick and tock differ, so each beat is read against its own kind before the accent.
    const ref = [0, 1].map(p => { const v = lv.filter((_, k) => k >= 5 && k <= 14 && k % 2 === p); return v.reduce((s, x) => s + x, 0) / v.length })
    const r = lv.map((v, k) => v / ref[k % 2]), at = s => r[Math.round(s / .2)]
    return { under: (at(3.2) + at(3.4)) / 2, mid: (at(3.8) + at(4)) / 2, back: (at(4.8) + at(5) + at(5.2) + at(5.4)) / 4,
      under2: (at(6.2) + at(6.4)) / 2, back2: (at(7.8) + at(8) + at(8.2)) / 3 }
  }
  const t0 = performance.now(), on = await levels(true), ms = performance.now() - t0
  return { on, off: await levels(false), ms }
})()`

const db = r => (20 * Math.log10(r)).toFixed(1) + ' dB'

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]

  if (label === 'desktop') {
    await page.goto(base)
    await page.until('!!window.__demo', 'demo started')
    const b = await page.js(BEAT)
    add('the beat runs at 5 Hz while the watch runs', b.run >= 13 && Math.abs(b.gap - .2) < .003 && b.spread < .006,
      `${b.run} ticks in 2.85 s, median ${(b.gap * 1000).toFixed(1)} ms apart (spread ${(b.spread * 1000).toFixed(1)} ms)`)
    add('silence while the second is frozen', b.frozen === 0 && b.quiet < .02, `${b.frozen} ticks from 3.3 to 6 s, level ${db(b.quiet)} against the running beat`)
    add('the heartbeat is the same 5 Hz beat, muffled', b.heart >= 10 && Math.abs(b.hgap - .2) < .003 && b.heartBright < b.tickBright * .7,
      `${b.heart} beats, median ${(b.hgap * 1000).toFixed(1)} ms, brightness ${b.heartBright.toFixed(3)} against ${b.tickBright.toFixed(3)} for the tick`)

    const a = await page.js(ACCENTS)
    const late = { edition: .45 }
    add('an accent at each event, on time', a.each.every(x => x.rise > 4 && x.delay != null && x.delay >= -.002 && x.delay < (late[x.e] ?? .06)),
      a.each.map(x => `${x.e} +${(x.delay * 1000).toFixed(0)} ms, ${x.rise > 900 ? 'from silence' : db(x.rise) + ' up'}`).join('; '))
    add('a fast pass over seven layers gives one click, a slow one seven', a.fast === 1 && a.slow === 7, `seven marks inside 50 ms: ${a.fast} click, 0.2 s apart: ${a.slow} clicks`)

    const d = await page.js(DUCK)
    add('ducking: the beat steps back under each accent', d.on.under > .3 && d.on.under < .55 && d.on.under2 > .3 && d.on.under2 < .55,
      `first two beats after each accent at ${db(d.on.under)} and ${db(d.on.under2)} (target 40 percent, ${db(.4)})`)
    add('ducking: and comes back over 1.6 s', d.on.mid > d.on.under + .08 && d.on.mid < d.on.back - .15 && d.on.back > .9 && d.on.back2 > .9,
      `0.8 s after: ${db(d.on.mid)}, 1.8 s after: ${db(d.on.back)} and ${db(d.on.back2)}`)
    add('stacked (the first try) does not duck', d.off.under > .9 && d.off.under2 > .9, `beats after the accents at ${db(d.off.under)} and ${db(d.off.under2)}`)
    add('offline render cost', d.ms < 4000, `9.5 s of sound rendered in ${d.ms.toFixed(0)} ms`)
  }

  // Live. ?mute=1 sets the costume's last gain to 0, so the check makes no noise while the AudioContext really runs.
  const { identifier } = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: HOOK })
  try {
    await page.goto(base + '?mute=1')
    await page.until('!!window.__demo', 'demo started')
    await wait(500)
    await page.js(`(async () => { for (let i = 0; i <= 20; i++) { scrollTo(0, innerHeight * .4 * i / 20); await new Promise(r => setTimeout(r, 25)) } scrollTo(0, 0) })()`)
    await wait(600)
    const pre = await page.js(`({ made: window.__acMade, dry: __demo.notes().filter(n => n.kind === 'beat').length, audible: __demo.notes().filter(n => n.audible).length })`)
    add('nothing can sound before the first click', pre.made === 0 && pre.audible === 0, `${pre.made} AudioContexts after a load and a scroll`)
    add('the score already runs, muted, for the X-ray', pre.dry > 5, `${pre.dry} beats scheduled on the page clock`)

    const xy = await page.js(`(() => { const b = document.getElementById('sound').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] })()`)
    const click = async () => { for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: xy[0], y: xy[1], button: 'left', clickCount: 1 }) }
    await click()
    await wait(500)
    const a1 = await page.js(`({ made: window.__acMade, ...__demo.audio() })`)
    add('a click on Sound starts the AudioContext', a1.made === 1 && a1.on && a1.state === 'running', `${a1.made} context, ${a1.state}, switch ${a1.on ? 'on' : 'off'}`)
    // Scroll into the moment like a person (small steps, not a jump), then rest there.
    await page.js(`(async () => { for (let i = 0; i <= 60; i++) { scrollTo(0, innerHeight * 1.6 * i / 60); await new Promise(r => setTimeout(r, 25)) } })()`)
    await wait(1400)
    const a2 = await page.js(`({ ...__demo.audio(), heard: __demo.notes().filter(n => n.audible && n.kind === 'accent').map(n => n.label), beats: __demo.notes().filter(n => n.audible && n.kind === 'beat').length, st: __demo.state })`)
    add('its clock advances while the page scrolls', a2.time - a1.time > 1.5 && a2.state === 'running', `${(a2.time - a1.time).toFixed(2)} s more on the audio clock`)
    add('the scroll plays the burst, then the bell as it comes to rest', a2.heard.includes('glass · burst') && a2.heard.includes('bell · 220 Hz') && a2.beats > 3 && a2.st.frozen && a2.st.tick === 0,
      `heard: ${a2.heard.join(', ')}; ${a2.beats} beats before the freeze, tick now ${a2.st.tick}`)
    const master = await page.js(`__demo.audio().master`)
    await click()
    await wait(1600)
    const a3 = await page.js(`__demo.audio()`)
    await wait(400)
    const a4 = await page.js(`__demo.audio()`)
    add('a second click fades it out and stops its clock', master > .9 && !a3.on && a3.master < .02 && a3.state === 'suspended' && a4.time === a3.time,
      `master ${master.toFixed(2)} before, ${a3.master.toFixed(3)} after, context ${a3.state}, clock ${a4.time === a3.time ? 'still' : 'moving'}`)
    await page.js(`scrollTo(0, 0)`)
  } finally {
    await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier })
  }
  return r
}

export async function reduced({ page, wait }) {
  // The first read moves Chrome's canvas from the GPU to the CPU, which redraws it with slightly different edges, so
  // read once before comparing.
  await page.js(`__demo.xray.hash()`)
  const a = await page.js(`({ still: __demo.xray.still, count: __demo.xray.count, hash: __demo.xray.hash(), draws: __demo.xray.draws, hand: __demo.hand() })`)
  await wait(1000)
  const b = await page.js(`({ hash: __demo.xray.hash(), draws: __demo.xray.draws, hand: __demo.hand() })`)
  return [
    { name: 'the X-ray is a composed still of an example stream', ok: a.still && a.count > 10 && a.hash === b.hash && a.draws === b.draws,
      detail: `${a.count} notes, drawn ${a.draws} times, ${a.hash === b.hash && a.draws === b.draws ? 'unchanged' : 'changed'} after 1 s` },
    { name: 'the watch hand holds still', ok: a.hand === b.hand },
  ]
}
