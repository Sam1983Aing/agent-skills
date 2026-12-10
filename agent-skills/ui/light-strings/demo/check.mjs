// Light Strings: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// The clock is paused and stepped by hand at 1/60 s (__demo.pause, run, advance), so the numbers don't depend on how
// fast headless Chrome draws, and the threads' slow drift is frozen (__demo.freeze) so the hand stays on the same threads. The light is read back from the GPU with readPixels, never judged from a screenshot.
// Wide screen:
// 1. The fan leaves the ink of the full stop.
// 2. Each third of the fan lands on its own card: every thread end sits on the card's left edge, inside its band.
// 3. The light carries on under the glass and fades out before the price.
// 4. A hand in the fan parts the threads softly: no hard line, and the ends stay on their cards.
// 5. The threads follow the hand on a spring: they set off slowly and never overshoot. The first try did neither.
// 6. Looking at a card swings the light to it: its band brightens, the others dim, and the card lifts 3 px.
// 7. The hand reaches the GPU: the frame changes where it is.
// 8. Nothing is cropped (a .buy's scrollWidth is skipped: its fill circle is scale(56) inside overflow:hidden), the page is locked to one screen, and the panel keeps clear of the words and the cards.
// Phone: the fan pours into the gap above the cards, with no landing and no parting.
// Reduced motion: the finished picture at once, springs that snap, and no drawing while nothing happens.

const READY = '!!window.__demo && __demo.ready'

const RESET = `(() => {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  __demo.pause(true); __demo.freeze(true); __demo.stiff(false); __demo.glass(true); __demo.focus(-1); __demo.handOff(); __demo.handNow();
  __demo.advance(2);
})()`

// mean brightness (r + g + b) of a rectangle, from a fresh frame
const LUM = `const lum = (x, y, w, h) => { const m = __demo.mean(x, y, w, h); return m[0] + m[1] + m[2]; };`

export async function check({ page, label }) {
  const r = []
  const add = (name, ok, detail = '') => r.push({ name, ok, detail })
  try { await page.until(READY, 'the arrival to finish', 20000) } catch (e) { add('WebGL2 draws the light', false, e.message); return r }
  add('WebGL2 draws the light', true)
  await page.js(RESET)
  if (label === 'phone') return phone(page, add, r)

  // 1. the origin
  const o = await page.js(`(() => { const s = __demo.state(), p = document.getElementById('page').getBoundingClientRect(), b = document.getElementById('stop').getBoundingClientRect();
    return { x: s.origin.x, y: s.origin.y, l: b.left - p.left, r: b.right - p.left, t: b.top - p.top, b: b.bottom - p.top } })()`)
  add('the fan leaves the ink of the full stop', o.x > o.l && o.x < o.r && o.y > o.t && o.y < o.b,
    `origin ${o.x.toFixed(1)}, ${o.y.toFixed(1)} in the full stop's box ${o.l.toFixed(0)}..${o.r.toFixed(0)} x ${o.t.toFixed(0)}..${o.b.toFixed(0)}`)

  // 2. landing
  const land = await page.js(`(() => { const s = __demo.state();
    return s.cards.map((c, k) => { let dx = 0, onCard = true, inBand = true;
      for (let j = 0; j < 13; j++) { const q = (k + 0.04 + 0.92 * j / 12) / 3, e = __demo.thread(q, 1, false);
        dx = Math.max(dx, Math.abs(e.x - c.x)); if (e.y < c.y + 4 || e.y > c.y + c.h - 4) onCard = false; if (e.y < c.band[0] - 0.5 || e.y > c.band[1] + 0.5) inBand = false; }
      return { dx, onCard, inBand }; }) })()`)
  add('each third of the fan lands on its own card', land.every(l => l.onCard && l.inBand && l.dx < 4),
    land.map((l, i) => `card ${i + 1}: ends within ${l.dx.toFixed(1)} px of the edge${l.onCard && l.inBand ? '' : ' (off its band)'}`).join(', '))

  // 3. glass light
  const glass = await page.js(`(() => { ${LUM} const c = __demo.state().cards[1], sx = c.x + c.w - c.stub, y = c.y + 22, h = c.h - 44;
    const read = () => ({ edge: lum(c.x + 12, y, 60, h), late: lum(sx - 46, y, 36, h), stub: lum(sx + 12, y, 60, h) });
    const on = read(); __demo.glass(false); const off = read(); __demo.glass(true);
    return { edge: on.edge - off.edge, late: on.late - off.late, stub: on.stub - off.stub } })()`)
  add('the light carries on under the glass', glass.edge > 12, `+${glass.edge.toFixed(1)} just inside the edge`)
  add('and fades out before the price', glass.late < glass.edge * 0.1 && glass.stub < glass.edge * 0.03,
    `+${glass.late.toFixed(1)} just before the perforation, ${glass.stub.toFixed(1)} under the price`)

  // 4. soft parting, ends stay on their cards
  const part = async stiff => page.js(`(() => { __demo.stiff(${stiff}); __demo.handOff(); __demo.handNow(); __demo.run(1);
    const p = __demo.thread(0.5, 0.5, false); __demo.hand(p.x, p.y); __demo.handNow(); __demo.run(4); __demo.advance(1 / 60);
    const st = __demo.state(), pts = [];
    for (let i = 0; i <= 2400; i++) { const q = 0.2 + 0.6 * i / 2400, t = __demo.thread(q, 0.5, true); if (t.near > 0.6) pts.push([t.dn, t.push]); }
    pts.sort((a, b) => a[0] - b[0]);
    let slope = 0, most = 0;
    for (let i = 0, j = 0; i < pts.length; i++) { most = Math.max(most, Math.abs(pts[i][1]));
      while (j < pts.length && pts[j][0] - pts[i][0] < 3) j++; if (j < pts.length) slope = Math.max(slope, (pts[j][1] - pts[i][1]) / (pts[j][0] - pts[i][0])); }
    // with the hand right on a landing point, the end of that thread must not move
    const e0 = __demo.thread(0.5, 1, false); __demo.hand(e0.x, e0.y); __demo.handNow(); __demo.run(4); __demo.advance(1 / 60);
    const a = __demo.thread(0.5, 1, false), b = __demo.thread(0.5, 1, true);
    __demo.handOff(); __demo.handNow(); __demo.stiff(false);
    return { slope, most, n: pts.length, endMove: Math.hypot(a.x - b.x, a.y - b.y), soft: st.hand.soft } })()`)
  const calm = await part(false), stiff = await part(true)
  add('a hand parts the threads softly, with no hard line', calm.slope < 0.8 && calm.most > 6 && stiff.slope > 3,
    `threads move up to ${calm.most.toFixed(1)} px, at most ${calm.slope.toFixed(2)} px per px across the hand (first try: ${stiff.slope.toFixed(2)})`)
  add('and the thread ends stay on their cards', calm.endMove < 0.01, `end moved ${calm.endMove.toFixed(3)} px with the hand on it`)

  // 5. springs
  const follow = async stiff => page.js(`(() => { __demo.stiff(${stiff}); const p = __demo.thread(0.5, 0.45, false);
    __demo.hand(p.x, p.y); __demo.handNow(); __demo.run(4);
    const x0 = __demo.state().pp.x, X = x0 + 200; __demo.hand(X, p.y); __demo.run(1 / 60);
    const first = (__demo.state().pp.x - x0) / 200; let over = 0, at = -1;
    for (let k = 1; k <= 150; k++) { __demo.run(1 / 60); const x = __demo.state().pp.x; over = Math.max(over, x - X); if (at < 0 && Math.abs(X - x) < 1) at = k / 60; }
    __demo.handOff(); __demo.handNow(); __demo.stiff(false); __demo.run(2);
    return { first, over, at } })()`)
  const sc = await follow(false), ss = await follow(true)
  add('the threads follow the hand on a spring', sc.first < 0.02 && sc.over < 0.5 && sc.at > 0 && sc.at < 1.6 && ss.first > 0.15,
    `first frame ${(sc.first * 100).toFixed(1)}% of the way (first try ${(ss.first * 100).toFixed(0)}%), overshoot ${sc.over.toFixed(2)} px, within 1 px after ${sc.at.toFixed(2)} s`)

  // 6. focus
  const foc = await page.js(`(() => { ${LUM} __demo.handOff(); __demo.handNow(); __demo.focus(-1); __demo.advance(3);
    const s = __demo.state(), band = c => lum(c.x - 64, c.band[0], 52, c.band[1] - c.band[0]);
    const before = s.cards.map(band); __demo.focus(1); __demo.advance(3);
    const s2 = __demo.state(), after = s2.cards.map(band), lift = s2.cards.map(c => c.lift);
    __demo.focus(-1); __demo.advance(3);
    return { before, after, lift } })()`)
  // the looked-at band keeps its light (a little more) while the other two dim, so its share of the light grows
  const share = a => a[1] / (a[0] + a[1] + a[2])
  add('looking at a card swings the light to it', foc.after[1] >= foc.before[1] && foc.after[0] < foc.before[0] * 0.9 && foc.after[2] < foc.before[2] * 0.9 && share(foc.after) > share(foc.before) * 1.1,
    foc.before.map((b, i) => `band ${i + 1}: ${b.toFixed(0)} to ${foc.after[i].toFixed(0)}`).join(', ') + `, its share ${(share(foc.before) * 100).toFixed(0)}% to ${(share(foc.after) * 100).toFixed(0)}%`)
  add('and the card lifts 3 px off the wall', Math.abs(foc.lift[1] + 3) < 0.05 && foc.lift[0] === 0 && foc.lift[2] === 0, `lift ${foc.lift.map(v => v.toFixed(2)).join(', ')} px`)

  // 7. the hand reaches the GPU
  const gpu = await page.js(`(() => { const p = __demo.thread(0.5, 0.55, false), x = p.x - 60, y = p.y - 60;
    __demo.handOff(); __demo.handNow(); __demo.run(1); const a = __demo.pixels(x, y, 120, 120);
    __demo.hand(p.x, p.y); __demo.handNow(); __demo.run(4); const b = __demo.pixels(x, y, 120, 120);
    let d = 0; for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    __demo.handOff(); __demo.handNow(); __demo.run(2);
    return d / (a.length / 4) })()`)
  add('the hand changes the frame on the GPU', gpu > 2, `${gpu.toFixed(1)} mean change per pixel around the hand`)

  // 8. layout
  const lay = await page.js(`(() => { const W = innerWidth, H = innerHeight, de = document.documentElement;
    const els = [...document.querySelectorAll('h1, .lede, .tk-name, .tk-what, .tk-price, .buy, .panel, .panel button, .note')].filter(e => e.offsetParent || e.getClientRects().length);
    const out = els.filter(e => { const b = e.getBoundingClientRect(); return b.left < -0.5 || b.top < -0.5 || b.right > W + 0.5 || b.bottom > H + 0.5 || (!e.matches('.buy') && e.scrollWidth > e.clientWidth + 1); }).map(e => e.className || e.tagName);
    const hit = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
    const pn = document.querySelector('.panel').getBoundingClientRect();
    const clash = ['h1', '.lede', '#tickets'].filter(s => hit(pn, document.querySelector(s).getBoundingClientRect()));
    return { sx: de.scrollWidth - W, sy: de.scrollHeight - H, out, clash } })()`)
  add('one locked screen, nothing cropped', lay.sx <= 0 && lay.sy <= 0 && lay.out.length === 0, `overflow ${lay.sx} x ${lay.sy}${lay.out.length ? ', cropped: ' + lay.out.join(', ') : ''}`)
  add('the panel keeps clear of the words and the cards', lay.clash.length === 0, lay.clash.join(', '))

  // the controls
  const ctl = await page.js(`(() => { const b = id => document.getElementById(id), pressed = id => b(id).getAttribute('aria-pressed');
    b('b-xray').click(); const x1 = document.documentElement.classList.contains('xray'); b('b-xray').click();
    b('b-stiff').click(); const s1 = __demo.state().hand.soft; b('b-stiff').click(); const s2 = __demo.state().hand.soft;
    b('b-glass').click(); const g1 = pressed('b-glass'); b('b-glass').click();
    b('b-slow').click(); const w1 = pressed('b-slow'); b('b-slow').click();
    return { x1, s1, s2, g1, w1, note: b('note').textContent.length } })()`)
  add('the panel controls do what they say', ctl.x1 && ctl.s1 === 4 && ctl.s2 === 34 && ctl.g1 === 'true' && ctl.w1 === 'true' && ctl.note > 20,
    `X-ray ${ctl.x1}, first-try core ${ctl.s1} px then ${ctl.s2} px, glass ${ctl.g1}, slow ${ctl.w1}`)
  const rep = await page.js(`(() => { __demo.freeze(false); __demo.pause(false); __demo.replay(); return __demo.ready })()`)
  try { await page.until(READY, 'replay', 12000); add('Replay runs the arrival again', rep === false, 'finished again') } catch { add('Replay runs the arrival again', false, 'never finished') }
  return r
}

async function phone(page, add, r) {
  const s = await page.js(`(() => { ${LUM} const st = __demo.state(), p = document.getElementById('page').getBoundingClientRect(), sp = document.getElementById('spill').getBoundingClientRect();
    const x = sp.left - p.left, y = sp.top - p.top, gap = lum(x + 10, y + 10, sp.width - 20, sp.height - 20);
    __demo.hand(sp.left + sp.width * 0.6, sp.top + sp.height * 0.5); __demo.handNow(); __demo.run(2); __demo.advance(1 / 60);
    const parted = Math.abs(__demo.thread(0.5, 0.6, true).push);
    __demo.handOff(); __demo.handNow();
    return { land: st.land, narrow: st.narrow, gap, parted } })()`)
  const hall = (10 + 27 + 32)
  add('the light pours into the gap above the cards', s.narrow && s.gap > hall + 20, `the gap reads ${s.gap.toFixed(0)}, the bare hall ${hall}`)
  add('no landing and no parting on a stacked phone layout', s.land === 0 && s.parted === 0, `land ${s.land}, push ${s.parted}`)
  const lay = await page.js(`(() => { const W = innerWidth;
    const els = [...document.querySelectorAll('h1, .lede, .tk-name, .tk-what, .tk-price, .buy, .panel')];
    return els.filter(e => { const b = e.getBoundingClientRect(); return b.left < -0.5 || b.right > W + 0.5 || (!e.matches('.buy') && e.scrollWidth > e.clientWidth + 1); }).map(e => e.className || e.tagName) })()`)
  add('nothing cropped', lay.length === 0, lay.join(', '))
  return r
}

export async function reduced({ page }) {
  const r = []
  const add = (name, ok, detail = '') => r.push({ name, ok, detail })
  let ready = true
  try { await page.until(READY, 'the still', 5000) } catch { ready = false }
  add('the finished picture at once', ready)
  if (!ready) return r
  const idle = await page.js(`new Promise(res => { const a = __demo.draws; setTimeout(() => res(__demo.draws - a), 1200) })`)
  add('no drawing while nothing happens', idle === 0, `${idle} frames drawn in 1.2 s at rest`)
  const snap = await page.js(`(() => { __demo.pause(true); const p = __demo.thread(0.5, 0.5, false); __demo.hand(p.x, p.y); __demo.run(1 / 60);
    __demo.hand(p.x + 150, p.y); __demo.run(1 / 60); const pp = __demo.state().pp.x - (p.x + 150);
    __demo.focus(0); __demo.run(1 / 60); const lift = __demo.state().cards[0].lift; __demo.focus(-1); __demo.handOff(); __demo.pause(false);
    return { pp, lift } })()`)
  add('the springs snap instead of moving', Math.abs(snap.pp) < 0.01 && Math.abs(snap.lift + 3) < 0.01, `hand gap ${snap.pp.toFixed(3)} px, lift ${snap.lift.toFixed(2)} px after one frame`)
  return r
}
