// Letter Lamps: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// The lamps run on their own clock, so every check holds it (debug.pause) and steps it (debug.advance) instead of
// trusting timers. Pointer and key events are real CDP input, so the page's own handlers do the work.
// 1. Arrival: the lamps come down, then the chef's lamp lights and its quote is read from the middle out.
// 2. The dimmer: how far you pull is how bright the lamp gets (0.75 × the pull at most), and the brightness alone
//    decides which words are lit, nearest first. The lit quote hands over once the pulled lamp passes 0.36.
// 3. Let go short and it springs back off. Let go past half and it stays on. A click drops a lamp, bouncing on its cord.
// 4. At rest every lamp bobs and sways, each on its own period.
// 5. Names nod their lamp and choose it, the thread follows. Arrow keys, Home and End choose lamps.
// 6. The room light moves with the selection (readPixels). The first try fades the quote whole and stacks two quotes.
// 7. X-ray, Replay and Slow motion do what they say.

const L = '__demo.lamps';
const state = (page) => page.js(`${L}.debug.state()`);
/* Steps the lamp clock to `ms` after the arrival started, or by `ms` from now with by = true. */
const to = (page, ms, by = false) => page.js(`(() => { const l = ${L}, s = l.debug.state();
  l.debug.advance(Math.max(0, ${by ? `${ms}` : `s.arrivedAt + ${ms} - s.now`})); return l.debug.state() })()`);

async function boot(page, url) {
  await page.goto(url);
  await page.until('!!(window.__demo && window.__demo.ready != null)', 'arrival');
  await page.js(`${L}.debug.pause()`);
}
const rect = (page, sel, i = 0) => page.js(`(() => { const r = document.querySelectorAll(${JSON.stringify(sel)})[${i}].getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, top: r.top, w: r.width, h: r.height } })()`);
const mouse = (page, type, x, y, down = false) => page.send('Input.dispatchMouseEvent', {
  type, x, y, button: down || type !== 'mouseMoved' ? 'left' : 'none', buttons: down ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 });
const key = async (page, k, code) => {
  await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code: k, windowsVirtualKeyCode: code });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: code });
};
const lit = (words, at = .5) => { const w = words.filter((x) => !x.last); return w.filter((x) => x.v > at).length / w.length; };
function rankCorr(a, b) {
  const rank = (v) => { const s = v.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), r = Array(v.length);
    for (let i = 0; i < s.length;) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2; i = j + 1; } return r; };
  const x = rank(a), y = rank(b), n = x.length, mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; }
  return sx && sy ? sxy / Math.sqrt(sx * sy) : 0;
}
const near = (words) => { const w = words.filter((x) => !x.last); return rankCorr(w.map((x) => x.d), w.map((x) => x.v)); };

/* Holds lamp i at a share of its reach with real mouse input, stepping the clock after each move. Returns the
   states seen at each share in `marks`. Leaves the button down unless release is true. */
async function drag(page, i, shares, release = true) {
  const r = await rect(page, '.ll-lamp', i);
  const reach = (await state(page)).reach;
  await mouse(page, 'mouseMoved', r.x, r.y);
  await mouse(page, 'mousePressed', r.x, r.y, true);
  const seen = [];
  let dy = 0;
  for (const k of shares) {
    const target = k * reach;
    while (dy < target - .01) {
      dy = Math.min(target, dy + reach / 10);
      await mouse(page, 'mouseMoved', r.x, r.y + dy, true);
      await to(page, 16, true);
    }
    seen.push(await state(page));
  }
  if (release) { await mouse(page, 'mouseReleased', r.x, r.y + dy, true); await to(page, 16, true); }
  return { seen, reach, x: r.x, y: r.y + dy };
}

export async function check({ page, url, label }) {
  const r = [];
  const add = (name, ok, detail = '') => r.push({ name, ok, detail });
  const base = url.split('?')[0];

  // 1. Arrival.
  await boot(page, base);
  const s0 = await to(page, 0);
  add('the lamps start up in the ceiling, unlit', s0.lamps.every((l) => l.drop < .05 && l.lit < .01), s0.lamps.map((l) => l.drop.toFixed(2)).join(' '));
  const s1 = await to(page, 1700);
  add('they come down before the light comes on (1.7 s)', s1.lamps[0].drop > .95 && s1.lamps[2].lit < .05, `T drop ${s1.lamps[0].drop.toFixed(2)}, F lit ${s1.lamps[2].lit.toFixed(2)}`);
  const s2 = await to(page, 2020);
  const order = near(s2.words[2]);
  add('the chef’s quote is read from the middle out while the lamp warms', order < -.8 && lit(s2.words[2]) > .1 && lit(s2.words[2]) < .9,
    `show ${s2.lamps[2].show.toFixed(2)}, ${Math.round(lit(s2.words[2]) * 100)}% of words lit, rank correlation of distance and light ${order.toFixed(2)}`);
  const s3 = await to(page, 3400);
  add('all down and the chef’s lamp fully on by 3.4 s, every word lit', s3.lamps.every((l) => l.drop > .999) && s3.lamps[2].lit > .99 && s3.words[2].every((w) => w.v === 1),
    `F lit ${s3.lamps[2].lit.toFixed(3)}`);

  // 3a. A short tug springs back.
  const tug = await drag(page, 0, [.3]);
  const sT = await to(page, 1800, true);
  add('a short tug (0.3 of the reach) springs back off', sT.current === 2 && sT.lamps[0].lit < .01 && Math.abs(sT.lamps[0].pull) < 2 && sT.words[2].every((w) => w.v === 1),
    `lit while held ${tug.seen[0].lamps[0].lit.toFixed(2)}, after: pull ${sT.lamps[0].pull.toFixed(1)} px, lit ${sT.lamps[0].lit.toFixed(2)}`);

  // 2. The dimmer, on the E.
  const shares = [.25, .5, .75, 1];
  const d = await drag(page, 3, shares, false);
  const lits = d.seen.map((s) => s.lamps[3].lit), fr = d.seen.map((s) => lit(s.words[3], .98));
  add('the pull is a dimmer: lit = 0.75 × the share of the reach', lits.every((v, i) => Math.abs(v - .75 * shares[i]) < .03), lits.map((v) => v.toFixed(2)).join(' / '));
  add('more pull, more of the quote fully lit', fr.every((v, i) => i === 0 || v > fr[i - 1]) && fr[0] < .05 && fr[3] > .95, fr.map((v) => Math.round(v * 100) + '%').join(' / '));
  const mid = near(d.seen[1].words[3]);
  add('half a pull lights the words nearest the middle of the light', mid < -.75, `rank correlation ${mid.toFixed(2)}`);
  const old = d.seen.map((s) => lit(s.words[2], .02));
  add('the lit quote hands over: gone once the pulled lamp passes 0.36', old[0] > 0 && old[1] === 0, `chef’s words still visible ${old.map((v) => Math.round(v * 100) + '%').join(' / ')}`);

  // 3b. Let go past half: it stays on.
  await mouse(page, 'mouseReleased', d.x, d.y, true);
  const sE = await to(page, 3000, true);
  add('let go past half and it stays on', sE.current === 3 && sE.lamps[3].lit > .99 && sE.words[3].every((w) => w.v === 1) && sE.words[2].every((w) => w.v === 0),
    `selected ${sE.current}, lit ${sE.lamps[3].lit.toFixed(2)}`);

  // 3c. Click a lamp that is off: it drops onto its springy cord and bounces before it settles.
  const a = await rect(page, '.ll-lamp', 1);
  await mouse(page, 'mouseMoved', a.x, a.y);
  await mouse(page, 'mousePressed', a.x, a.y, true);
  await mouse(page, 'mouseReleased', a.x, a.y, true);
  const track = await page.js(`(() => { const l = ${L}, out = []; for (let i = 0; i < 150; i++) { l.debug.advance(20); out.push(l.debug.state().lamps[1].pull) } return out })()`);
  const home = sE.reach, crossings = track.slice(1).filter((p, i) => Math.sign(p - home) !== Math.sign(track[i] - home)).length;
  add('a click drops a lamp onto its cord, and it bounces before it settles', (await state(page)).current === 1 && crossings >= 2 && Math.abs(track[track.length - 1] - home) < 1.5,
    `${crossings} swings through the rest height, overshoot ${(Math.max(...track) - home).toFixed(1)} px, then ${Math.abs(track[track.length - 1] - home).toFixed(2)} px off it`);

  // 4. At rest: a slow bob and a sway, each lamp on its own period.
  const rest = await page.js(`(() => { const l = ${L}, s = []; for (let i = 0; i < 480; i++) { l.debug.advance(50); s.push(l.debug.state().lamps.map((x) => [x.bob, x.angle])) } return s })()`);
  const bob = [0, 1, 2, 3, 4].map((i) => rest.map((f) => f[i][0])), ang = [0, 1, 2, 3, 4].map((i) => rest.map((f) => f[i][1] * 57.3));
  const range = (a) => Math.max(...a) - Math.min(...a);
  /* The bob's period, from the times it rises through its rest height (24 s of samples, 50 ms apart). */
  const period = (a) => { const up = []; for (let i = 1; i < a.length; i++) if (a[i - 1] < 0 && a[i] >= 0) up.push(i - 1 + -a[i - 1] / (a[i] - a[i - 1]));
    return up.length > 1 ? (up[up.length - 1] - up[0]) / (up.length - 1) * .05 : 0; };
  const periods = bob.map(period), sorted = [...periods].sort((p, q) => p - q);
  add('every lamp bobs slowly on its cord', bob.every((b) => range(b) > 2.5 && range(b) < 30), bob.map((b) => range(b).toFixed(1) + 'px').join(' '));
  add('and sways a little', ang.every((a) => range(a) > .25 && Math.max(...a.map(Math.abs)) < 8), ang.map((a) => range(a).toFixed(2) + '°').join(' '));
  add('each lamp bobs on its own slow period (5 to 7 s, no two alike)', periods.every((p) => p > 5 && p < 7.2) && sorted.every((p, i) => i === 0 || p - sorted[i - 1] > .15),
    periods.map((p) => p.toFixed(2) + ' s').join(' '));

  // 5. Names and keys.
  const nm = await rect(page, '.who', 0);
  const before = (await state(page)).lamps[0].ty;
  await mouse(page, 'mouseMoved', nm.x, nm.y);
  const nod = await to(page, 140, true);
  add('pointing at a name makes its lamp dip, like a nod', nod.lamps[0].ty - before > 4, `${(nod.lamps[0].ty - before).toFixed(1)} px`);
  await mouse(page, 'mousePressed', nm.x, nm.y, true);
  await mouse(page, 'mouseReleased', nm.x, nm.y, true);
  await to(page, 2400, true);
  await new Promise((ok) => setTimeout(ok, 900));    /* the thread is a CSS transition, in real time */
  const th = await page.js(`(() => { const t = document.querySelector('.thread'), n = document.querySelector('.who.on'), p = t.offsetParent.getBoundingClientRect(), r = n.getBoundingClientRect(), q = t.getBoundingClientRect();
    return { left: q.left - r.left, width: q.width - r.width, gap: q.top - r.bottom, name: n.textContent } })()`);
  const sN = await state(page);
  add('clicking a name switches its lamp on and the thread moves under it', sN.current === 0 && sN.lamps[0].lit > .99 && Math.abs(th.left) < 1.5 && Math.abs(th.width) < 1.5 && Math.abs(th.gap) < 2,
    `${th.name}: thread ${th.left.toFixed(1)} px off, ${th.width.toFixed(1)} px wider, ${th.gap.toFixed(1)} px below`);
  await page.js(`document.querySelector('.ll-lamp[aria-selected="true"]').focus()`);
  await key(page, 'ArrowRight', 39);
  const k1 = await page.js(`[${L}.current, [...document.querySelectorAll('.ll-lamp')].indexOf(document.activeElement)]`);
  await key(page, 'End', 35);
  const k2 = await page.js(`${L}.current`);
  await key(page, 'Home', 36);
  const k3 = await page.js(`${L}.current`);
  add('arrow keys, End and Home choose lamps (focus follows)', k1[0] === 1 && k1[1] === 1 && k2 === 4 && k3 === 0, `right ${k1.join('/')}, end ${k2}, home ${k3}`);

  // 6a. The room light follows the selection.
  const gl = await page.js(`${L}.debug.gl`);
  if (gl) {
    const probe = `(() => { const l = ${L}; l.debug.advance(3000); const s = l.debug.state(), c = document.querySelector('.cloth').getBoundingClientRect(), v = document.querySelector('#light').getBoundingClientRect();
      const y = c.top + c.height * .48 - v.top, lum = (p) => p ? .2126 * p[0] + .7152 * p[1] + .0722 * p[2] : -1;
      return [lum(l.debug.sample(s.lamps[0].poolX, y)), lum(l.debug.sample(s.lamps[4].poolX, y))] })()`;
    const a = await page.js(probe);
    await page.js(`${L}.select(4)`);
    const b = await page.js(probe);
    /* On a phone the pools are wide and the lamps close, so the difference is smaller there. */
    add('the pool of light on the cloth moves with the lamp (GPU pixels)', a[0] - a[1] > 25 && b[1] - b[0] > 25,
      `T lit: under T ${a[0].toFixed(0)}, under L ${a[1].toFixed(0)}. L lit: ${b[0].toFixed(0)}, ${b[1].toFixed(0)}`);
  } else add('the pool of light on the cloth moves with the lamp', false, 'no WebGL2');

  // 6b. The first try: the quote fades as one, and a pulled lamp's quote lands on top of the lit one.
  await page.js(`${L}.select(2); ${L}.debug.advance(3000); document.getElementById('mode-first').click(); ${L}.debug.advance(800)`);
  const f = await drag(page, 3, [.42], false);       /* short of half, so letting go springs back */
  const fw = f.seen[0].words[3].map((w) => w.v), places = await page.js(`[...document.querySelectorAll('.place')].filter((p) => getComputedStyle(p).visibility === 'visible').length`);
  add('first try: the quote fades in whole (no order)', Math.max(...fw) - Math.min(...fw) < .011 && fw[0] > .2, `every word at ${fw[0].toFixed(2)}`);
  add('first try: two quotes at once', places >= 2 && lit(f.seen[0].words[2]) > .9, `${places} quotes visible`);
  await mouse(page, 'mouseReleased', f.x, f.y, true);
  await page.js(`${L}.debug.advance(1600); document.getElementById('mode-words').click(); ${L}.debug.advance(600)`);
  add('back to word by word', !(await page.js(`${L}.firstTry`)));

  // 7. X-ray, Replay, Slow motion.
  await page.js(`document.getElementById('xray').click(); ${L}.debug.advance(16)`);
  const x = await page.js(`(() => { const w = document.querySelector('#p2 .ll-w'), f = document.querySelector('#p2 .ll-front');
    return { on: document.querySelector('.room').classList.contains('ll-xray'), d: getComputedStyle(w, '::after').content, dd: w.dataset.d, ring: parseFloat(f.style.width), op: getComputedStyle(f).opacity,
      tag: getComputedStyle(document.querySelector('.ll-lamp'), '::after').content } })()`);
  add('X-ray: each word shows its distance, the ring shows the light’s reach, each lamp its brightness', x.on && x.d === `"${x.dd}"` && x.ring > 20 && x.op === '1' && /lit/.test(x.tag),
    `word ${x.d}, ring ${Math.round(x.ring)} px wide, lamp tag ${x.tag}`);
  await page.js(`document.getElementById('xray').click()`);
  await page.js(`document.getElementById('replay').click(); ${L}.debug.advance(800)`);
  const up = await state(page);
  const back = await to(page, 100 + 3400, true);     /* the lamps start down again 900 ms after the click */
  add('Replay sends the lamps up and brings them down again', up.lamps.every((l) => l.drop < .05) && !up.arrived && back.arrived && back.lamps[2].lit > .99,
    `drops on the way up ${up.lamps.map((l) => l.drop.toFixed(2)).join(' ')}`);
  await page.js(`document.getElementById('slow').click(); ${L}.debug.pause(false)`);
  const t0 = (await state(page)).now;
  await new Promise((ok) => setTimeout(ok, 1000));
  const t1 = (await state(page)).now;
  await page.js(`document.getElementById('slow').click()`);
  add('Slow motion runs the lamps’ clock at a quarter', t1 - t0 > 150 && t1 - t0 < 400, `${Math.round(t1 - t0)} ms of lamp time in 1 s`);
  return r;
}

export async function reduced({ page }) {
  await page.until('!!(window.__demo && window.__demo.lamps)', 'lamps');
  await new Promise((ok) => setTimeout(ok, 600));
  const s = await page.js(`(() => { const st = ${L}.debug.state();
    return { st, op: [...document.querySelectorAll('#p2 .ll-w')].every((w) => getComputedStyle(w).opacity === '1'),
      others: [...document.querySelectorAll('.place')].filter((p) => getComputedStyle(p).visibility === 'visible').length } })()`);
  return [
    { name: 'the chef’s lamp is on and down at once', ok: s.st.lamps[2].lit === 1 && Math.abs(s.st.lamps[2].pull - s.st.reach) < .5, detail: `pull ${s.st.lamps[2].pull.toFixed(1)} of ${s.st.reach.toFixed(1)}` },
    { name: 'its quote is fully lit, and only that one', ok: s.op && s.st.words[2].every((w) => w.v === 1) && s.others === 1 },
    { name: 'nothing swings or bobs', ok: s.st.lamps.every((l) => l.angle === 0 && l.bob === 0) }
  ];
}
