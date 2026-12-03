// Scroll Rests: a fast scroll down is caught a few steps before each chapter rest, glided onto it with Lenis and held
// still until that rest's content has been on screen long enough, then let go.
// From Chronos · Frozen in Time, src/v2/stops.ts (c04). Sam, 2 Dec 2026: "if the user scroll too fast, the text of the
// color doesn't have time to appear... add a short stop. So even if they scroll fast, the text animation will appear
// first with the color, and then as we continue scrolling, it will appear to the next color".
//
// Only on the way down, only for smooth (wheel and trackpad) scroll, each rest once per visit. Going back up never
// catches. Native scroll (touch, keys, the scrollbar) never catches. The page's own animated jumps call pause() first.

/**
 * @param {object} o
 * @param {import('lenis').default} o.lenis   driven by your own requestAnimationFrame loop (autoRaf: false)
 * @param {() => number[]} o.rests            scroll positions in px, top to bottom, read every frame (resizes just work)
 * @param {(k: number, now: number) => boolean} o.ready   true once rest k's content is the one on screen
 * @param {number | number[]} [o.stay]        ms the content stays up before the scroll lets go, one per rest or one for all
 * @param {number} [o.most]                   ms: never hold longer than this, whatever happens
 * @param {number} [o.catchVh]                how far before a rest (vh) a scroll down is caught and glided onto it
 * @param {number} [o.rearmVh]                leave the rests by this much (vh) and they all stop again next time
 * @param {number} [o.glide]                  seconds for the glide onto the rest
 * @param {() => number} [o.scale]            time scale (a slow-motion control multiplies every duration)
 * @param {() => boolean} [o.enabled]         off under reduced motion, or for a first-try comparison
 * @param {(e: object) => void} [o.onEvent]   catch, arrive, ready, release (for an X-ray or a check)
 */
export function setupRests({ lenis, rests, ready, stay = 1500, most = 4200, catchVh = 10, rearmVh = 60, glide = .55,
  scale = () => 1, enabled = () => true, onEvent = () => {} }) {
  const done = new Set()   // rests already held on this visit
  let hold = null          // { k, since, arrived, readyAt }
  let last = -1, quietUntil = 0
  const vh = () => innerHeight / 100
  const stayOf = k => (Array.isArray(stay) ? stay[Math.min(k, stay.length - 1)] : stay) * scale()

  function release(now, why) {
    if (!hold) return
    done.add(hold.k)
    onEvent({ type: 'release', k: hold.k, t: now, y: scrollY, why })
    hold = null
    lenis.start()   // start() resets Lenis's target to where the page is, so the input swallowed during the hold is gone
  }

  return {
    /** The page's own animated jumps (a chapter link, a Reserve button) pass through without stopping. */
    pause(ms) { quietUntil = performance.now() + ms },
    /** Let go now and forget which rests were held (a Replay, a jump to the top, the rests switched off). */
    reset() { release(performance.now(), 'reset'); done.clear() },
    /** Every frame, right after lenis.raf(now). y: the scroll in px. */
    frame(y, now) {
      const r = rests()
      if (hold) {
        // The clock starts once the rest's content is the one on screen, not when the scroll was caught.
        if (!hold.readyAt && ready(hold.k, now)) { hold.readyAt = now; onEvent({ type: 'ready', k: hold.k, t: now, y }) }
        if (!enabled()) release(now, 'off')
        else if (hold.readyAt && now - hold.readyAt > stayOf(hold.k)) release(now, 'stay')
        else if (now - hold.since > most * scale()) release(now, 'most')
        last = y
        return
      }
      if (y < r[0] - rearmVh * vh() || y > r[r.length - 1] + rearmVh * vh()) done.clear()   // a new visit stops again
      const down = y > last + .02 * vh() && lenis.isScrolling === 'smooth' && lenis.direction === 1 && now > quietUntil
      // Caught when this frame reaches a rest it was short of, even a flick that carries past it in one frame (it then
      // glides back the few steps).
      if (enabled() && down) for (let k = 0; k < r.length; k++) {
        if (done.has(k) || last >= r[k] || y < r[k] - catchVh * vh()) continue
        const h = hold = { k, since: now, arrived: 0, readyAt: 0 }
        onEvent({ type: 'catch', k, t: now, y })
        lenis.scrollTo(r[k], { duration: glide * scale(), lock: true, force: true, onComplete: () => {
          if (hold !== h) return
          h.arrived = performance.now()
          lenis.stop()   // wheel input is swallowed (preventDefault) until start()
          onEvent({ type: 'arrive', k, t: h.arrived, y: scrollY })
        } })
        break
      }
      last = y
    },
    /** For an X-ray: what the rests are doing right now. */
    get state() { return hold ? { holding: true, ...hold, stay: stayOf(hold.k), most: most * scale() } : { holding: false } },
    get holding() { return !!hold },
    get quiet() { return performance.now() < quietUntil },
  }
}
