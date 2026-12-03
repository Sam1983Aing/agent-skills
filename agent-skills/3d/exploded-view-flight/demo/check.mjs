// Exploded View Flight: the mechanism, measured on the demo (run by scripts/check-demo.mjs).
// 1. It plays on load: the camera is already on its way on the first screen, no click needed.
// 2. The camera passes the layers in order, back to front: from the first layer stop to the last, neither the camera
//    nor the point it looks at ever moves back toward the caseback, and each stop looks at a layer further along.
// 3. Its speed falls to zero at every stop: per vh of scroll it stands still through each hold, is nearly still just
//    before it, and is fastest between stops.
// 4. The names at each stop are the layers it looks at: the named layers are the ones nearest its line of sight.
// 5. No name points at a hidden part: from each stop, the line of sight to every dot meets that layer's own surface
//    first (a ray against the real triangles). Dots whose pivot failed have slid onto a visible point of their layer.
// 6. The route never goes through a part: the camera stays outside every visible part's box all the way.
// 7. The names stay on screen, clear of each other and of the panel.
// 8. The first try hides layers behind each other. X-ray shows the route and the stops. Replay and Slow motion work.

async function load(page, url) {
  await page.goto(url)
  await page.until('!!window.__demo', 'watch built', 40000)
}
const overlap = (a, b, pad = 0) => a.l < b.r + pad && b.l < a.r + pad && a.t < b.b + pad && b.t < a.b + pad

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  await load(page, url)

  // 1. Autoplay.
  const a0 = await page.js('__demo.state')
  await wait(1600)
  const a1 = await page.js('__demo.state')
  add('the flight plays on load (no click needed)', a0.auto && a1.s > a0.s + 15, `scroll ${a0.s.toFixed(0)} to ${a1.s.toFixed(0)} vh in 1.6 s, autoplay ${a1.auto}`)
  await page.js('__demo.hold()')

  // 2. Order, back to front.
  const ord = await page.js(`(() => {
    const d = __demo, st = d.stops(), lay = st.filter(s => s.labels.length), from = lay[0].h0, to = lay[lay.length - 1].h1
    let cz = -Infinity, tz = -Infinity, back = 0, tback = 0, first = null, last = null
    for (let s = from; s <= to; s += .5) {
      const c = d.sample(s)
      if (c.pos[2] < cz) back = Math.max(back, cz - c.pos[2]); else cz = c.pos[2]
      if (c.t[2] < tz) tback = Math.max(tback, tz - c.t[2]); else tz = c.t[2]
      first ??= c; last = c
    }
    const targets = lay.map(s => s.t[2]), anchors = d.anchors()
    const named = lay.map(s => Math.min(...s.labels.map(l => anchors[l][2])))
    return { back, tback, targets, named, cz0: first.pos[2], cz1: last.pos[2], ids: lay.map(s => s.id) }
  })()`)
  const rising = (a) => a.every((v, i) => i === 0 || v > a[i - 1])
  add('the camera never moves back toward the caseback during the flight', ord.back < .005, `camera z from ${ord.cz0.toFixed(2)} to ${ord.cz1.toFixed(2)}, largest step back ${ord.back.toFixed(4)}`)
  add('nor does the point it looks at', ord.tback < .005, `largest step back ${ord.tback.toFixed(4)}`)
  add('each stop looks further along the axis, and names layers further along', rising(ord.targets) && rising(ord.named),
    ord.ids.map((id, i) => `${id.slice(3)} ${ord.targets[i].toFixed(2)}`).join(', '))

  // 3. Speed per vh of scroll: zero through each hold, falling steadily to near zero over the last 12 vh into each
  //    stop and rising the same way out, fastest between stops.
  const sp = await page.js(`(() => {
    const d = __demo, st = d.stops(), h = .2
    const v = s => { const a = d.sample(s - h), b = d.sample(s + h); return Math.hypot(...a.pos.map((x, i) => b.pos[i] - x)) / (2 * h) + Math.hypot(...a.t.map((x, i) => b.t[i] - x)) / (2 * h) }
    const legs = st.slice(0, -1).map((k, i) => { let peak = 0, at = 0; for (let s = k.h1; s <= st[i + 1].h0; s += .25) { const x = v(s); if (x > peak) { peak = x; at = s } } return { peak, mid: (at - k.h1) / (st[i + 1].h0 - k.h1) } })
    const ease = (from, to, peak) => { let prev = Infinity, mono = true; for (let s = from; Math.sign(to - from) * (to - s) >= 0; s += Math.sign(to - from) * .25) { const x = v(s); if (x > prev + peak * 1e-3) mono = false; prev = x } return { mono, end: prev / peak } }
    return st.map((k, i) => {
      let hold = 0; for (let s = k.h0 + 1; s <= k.h1 - 1; s += 1) hold = Math.max(hold, v(s))
      const into = i ? ease(k.h0 - 12, k.h0 - .5, legs[i - 1].peak) : null, out = i < st.length - 1 ? ease(k.h1 + 12, k.h1 + .5, legs[i].peak) : null
      return { id: k.id, hold, into, out, leg: legs[i] }
    })
  })()`)
  add('the camera stands still through every stop', sp.every(s => s.hold < 1e-6), sp.map(s => `${s.id} ${s.hold.toExponential(0)}`).join(', '))
  const eased = (e) => !e || (e.mono && e.end < .05)   // a half-cosine ease over a 50 vh move is at 3.2% of its top speed 0.5 vh out
  add('its speed falls steadily to near zero over the last 12 vh into each stop, and rises the same way out', sp.every(s => eased(s.into) && eased(s.out)),
    `speed 0.5 vh from the stop, as a share of that move's top speed: ${sp.map(s => `${s.id.replace('an-', '')} ${s.into ? (s.into.end * 100).toFixed(1) : '-'}/${s.out ? (s.out.end * 100).toFixed(1) : '-'}%${(s.into && !s.into.mono) || (s.out && !s.out.mono) ? ' (not steady)' : ''}`).join(', ')}`)
  add('and it is fastest midway between stops', sp.slice(0, -1).every(s => s.leg.mid > .25 && s.leg.mid < .75), `top speed at ${sp.slice(0, -1).map(s => `${(s.leg.mid * 100).toFixed(0)}%`).join(' ')} of each move`)

  // 4 and 5. At each stop: who is named, where the dots sit, and the labels on screen.
  const stops = await page.js(`(() => {
    const d = __demo, panel = document.querySelector('.panel').getBoundingClientRect()
    return d.stops().filter(s => s.labels.length).map(s => {
      const rank = d.sightRank(s.id)   // also puts the camera at the stop
      return { id: s.id, named: s.labels, look: rank.slice(0, s.labels.length).map(x => x.layer), offs: rank.slice(0, s.labels.length + 1).map(x => x.layer + ' ' + x.off.toFixed(2)),
        labels: d.labels(), W: innerWidth, H: innerHeight, panel: { l: panel.left, r: panel.right, t: panel.top, b: panel.bottom } }
    })
  })()`)
  const same = (a, b) => a.length === b.length && a.every(x => b.includes(x))
  add('the names at each stop are the layers it looks at (nearest its line of sight)', stops.every(s => same(s.named, s.look)),
    stops.map(s => `${s.id.replace('an-', '')}: ${s.offs.join(', ')}`).join('; '))
  const all = stops.flatMap(s => s.labels.map(l => ({ ...l, stop: s.id })))
  const shown = stops.every(s => s.named.every(n => s.labels.some(l => l.layer === n && l.o > .99)))
  add('every name is fully shown at its stop', shown, `${all.length} names at ${stops.length} stops`)
  add('no name points at a part hidden behind another one', all.every(l => !l.by), all.filter(l => l.by).map(l => `${l.layer} behind ${l.by}`).join(', ') || 'every line of sight meets its own layer first')
  const moved = all.filter(l => l.moved)
  add('every dot sits on its own layer (pivots that failed slid onto a visible point)', all.every(l => l.on),
    moved.map(l => `${l.layer} ${l.pivot.hidden ? `pivot behind the ${l.pivot.hidden}` : 'pivot over a gap'}, moved ${l.moved.px} px`).join(', '))

  // 7. On screen, apart, clear of the panel.
  const onScreen = all.every(l => l.l >= 0 && l.t >= 0 && l.r <= stops[0].W && l.b <= stops[0].H)
  add('every name stays on screen', onScreen, all.filter(l => !(l.l >= 0 && l.t >= 0 && l.r <= stops[0].W && l.b <= stops[0].H)).map(l => `${l.layer} [${[l.l, l.t, l.r, l.b].map(Math.round)}]`).join(', ') || `${stops[0].W} x ${stops[0].H}`)
  const clash = stops.flatMap(s => s.labels.flatMap((a, i) => s.labels.slice(i + 1).filter(b => overlap(a, b, 4)).map(b => `${a.layer}/${b.layer}`)))
  add('the names of one stop never overlap', clash.length === 0, clash.join(', ') || 'apart')
  const under = all.filter(l => overlap(l, stops.find(s => s.id === l.stop).panel))
  add('no name sits under the panel', under.length === 0, under.map(l => l.layer).join(', ') || 'clear')

  // 6. The route against every part.
  const cl = await page.js('__demo.clearance(.5)')
  add('the route never goes through a part', cl.count === 0 && cl.min > .1, `closest ${cl.min.toFixed(2)} units (${(cl.min * 21).toFixed(0)} mm) from the ${cl.worst.part}'s box, at ${cl.worst.s} vh`)

  // 8. The first try, X-ray, Replay, Slow motion.
  const f = await page.js(`(() => { const r = __demo.firstTry(); const a = __demo.at(100).camera, b = __demo.at(500).camera
    return { ...r, still: Math.hypot(...a.map((x, i) => x - b[i])) < 1e-9 } })()`)
  add('the first try: one fixed angle, whatever the scroll', f.still)
  add('and from it the layers hide each other', f.hidden >= 3, `${f.hidden} of ${f.of} layers behind another part: ${f.layers.filter(l => l.by).map(l => `${l.layer} behind ${l.by}`).join(', ')}`)
  await page.js(`document.querySelector('input[name="mode"][value="flight"]').click()`)
  const x = await page.js(`(() => { document.getElementById('xray').click(); const s = __demo.stops().find(s => s.id === 'an-train'); __demo.at((s.h0 + s.h1) / 2)
    return { ...__demo.xrayInfo(), pressed: document.getElementById('xray').getAttribute('aria-pressed'), names: __demo.labels().length } })()`)
  add('X-ray shows the route, a dot at each of the six stops and their numbers', x.visible && x.route && x.stops === 6 && x.tags === 6 && x.pressed === 'true', `route ${x.route}, ${x.stops} stops, ${x.tags} tags`)
  add('X-ray hides the flight\'s names while it shows the route', x.names === 0)
  await page.js(`document.getElementById('xray').click()`)
  await page.js(`document.getElementById('slow').click()`)
  const slow = await page.js(`({ k: __demo.state.k, pressed: document.getElementById('slow').getAttribute('aria-pressed') })`)
  add('Slow motion runs the flight at a quarter speed', slow.k === .25 && slow.pressed === 'true')
  const rp = await page.js(`(() => { document.getElementById('slow').click(); __demo.at(400); document.getElementById('replay').click(); return __demo.state })()`)
  await wait(800)
  const rp2 = await page.js('__demo.state')
  add('Replay goes back to the caseback and plays again', rp.s === 0 && rp.auto && rp2.s > 2, `scroll 400 to ${rp.s.toFixed(0)}, then ${rp2.s.toFixed(1)} vh 0.8 s later`)
  await page.js('__demo.hold()')
  return r
}

export async function reduced({ page, wait }) {
  await page.until('!!window.__demo', 'watch built', 40000)
  const a = await page.js('({ s: __demo.state, n: __demo.labels() })')
  await wait(1000)
  const b = await page.js('__demo.state')
  return [
    { name: 'no autoplay, nothing moves', ok: !a.s.auto && a.s.s === b.s },
    { name: 'it rests on a stop, as a still', ok: !!a.s.stop && a.s.stop.startsWith('an-'), detail: a.s.stop },
    { name: 'the stop\'s names are fully shown', ok: a.n.length > 0 && a.n.every(l => l.o > .99), detail: a.n.map(l => l.text).join(', ') },
  ]
}
