// Drawn Photo Change, the demo: Ferrow's pinned cabins run. Three photos and a live canvas, changed by the scroll.
// The technique is in drawn.js. This file is the run: how the scroll (or a clock) becomes a position k, from 0 (the 30)
// to 3 (inside the 50), and how k becomes "picture i0 changing into the next, u of the way".
import p30 from './cabin-30.jpg';
import p50 from './cabin-50.jpg';
import p80 from './cabin-80.jpg';
const photos = { 30: p30, 50: p50, 80: p80 };   // inlined as data URLs by scripts/bundle-demo.mjs
import { createDrawnChange } from './drawn.js';
import { createPorch } from './porch.js';

const $ = (s) => document.querySelector(s);
const root = document.documentElement;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = new URLSearchParams(location.search);
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// The run, in screens of scroll: rest, change, rest, change, rest, change into the live canvas, rest.
// The changes keep Ferrow's room (measured on the final page at 1440 x 900): 0.38 of a screen for a photo (340 px),
// 0.78 for the change into the walk (700 px). Each change gets its own straight window and the shader eases it.
const PLAN = [.3, .38, .3, .38, .3, .78, .5];
const RUN = PLAN.reduce((s, v) => s + v, 0);
const CLOCK = 1.7;     // seconds a change takes when a clock plays it (Ferrow's phones on a tap; here Replay and the tabs)
const EASE = .19;      // seconds: the picture follows the scroll like Ferrow's Lenis (lerp 0.085), so a wheel notch glides

history.scrollRestoration = 'manual';
const run = $('.run'), view = $('.view'), shade = $('.shade');
const pics = ['30', '50', '80'].map((n, i) => {
  const im = new Image(); im.className = 'pic'; im.dataset.i = String(i); im.decoding = 'async';
  im.alt = `The Ferrow ${n}, in the forest`; im.src = photos[n];
  view.insertBefore(im, shade); return im;
});
const porch = createPorch(view, { before: shade });
const PICS = [...pics, porch.canvas];
let mode = RM ? 'fade' : ['cream', 'fade'].includes(Q.get('mode')) ? Q.get('mode') : 'drawn';
// no WebGL2, a failed compile or a lost context: the cross-fade takes over (later, the page may still be starting)
const fx = RM ? null : createDrawnChange(view, { before: shade, onFail: () => setTimeout(() => { if (mode !== 'fade') setMode('fade', false); }) });

const cards = [...document.querySelectorAll('.card')], tabs = [...document.querySelectorAll('.index button')];
const block = $('.block'), inside = $('.inside'), name = $('.name'), stops = $('.rail .stops');
const NAMES = [['Ferrow 30', '31 m² · sleeps 2'], ['Ferrow 50', '50 m² · sleeps 4'], ['Ferrow 80', '82 m² · sleeps 8']];

let vh = innerHeight;
function layout() { vh = innerHeight; run.style.height = `${Math.round((RUN + 1) * vh)}px`; porch.fit(); }
layout();

// scroll y -> k: whole numbers at the rests, straight through each change window
function kOfScroll(y) {
  let s = (y - run.offsetTop) / vh, k = 0;
  for (let i = 0; i < PLAN.length; i++) {
    if (i % 2) k += clamp(s / PLAN[i]);
    s -= PLAN[i];
    if (s <= 0) break;
  }
  return k;
}
// k -> the scroll y that shows it (the middle of a rest for a whole number, a quarter into the last one)
function scrollFor(k) {
  let y = 0;
  for (let i = 0; i < PLAN.length; i++) {
    const len = PLAN[i];
    if (i % 2 === 0) { if (k <= 1e-6) return Math.round(run.offsetTop + (y + len * (i === PLAN.length - 1 ? .25 : .5)) * vh); }
    else { if (k < 1 - 1e-6) return Math.round(run.offsetTop + (y + k * len) * vh); k -= 1; }
    y += len;
  }
  return Math.round(run.offsetTop + y * vh);
}

// ---- who drives k: the scroll, or a clock (the autoplay, Replay, the tabs), until the visitor scrolls ----
let shown = 0, target = 0, clock = null, prog = 0, slow = Q.get('slow') === '1', xray = false, snap = false;
function play(to, delay = 0) { clock = { from: shown, to: clamp(to, 0, PICS.length - 1), t0: performance.now() + delay, per: CLOCK * (slow ? 4 : 1) }; D.played = clock.t0; }
function syncScroll(k) { prog = scrollFor(k); scrollTo({ top: prog, behavior: 'instant' }); target = shown = k; }
function takeOver() { if (clock) clock = null; root.classList.add('scrolled'); }
addEventListener('wheel', takeOver, { passive: true });
addEventListener('touchstart', takeOver, { passive: true });
addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key) && e.target === document.body) takeOver(); });
addEventListener('scroll', () => { if (Math.abs(scrollY - prog) > 2) takeOver(); }, { passive: true });
addEventListener('resize', () => { layout(); if (!clock) syncScroll(Math.round(shown)); });

// The first try: Ferrow's cross-fade, squeezed into the middle 60 % of a step that was itself a smoothstep over 0.24 of
// the run (here: inside the change window's middle three quarters). Reduced motion and a failed WebGL get it too.
const fadeOf = (u) => ss(.2, .8, ss(.125, .875, u));

function render(t) {
  const n = PICS.length;
  const i0 = Math.min(n - 2, Math.floor(shown)), u = clamp(shown - i0);
  const changing = u > .0005 && u < .9995;
  const on = changing ? i0 : Math.round(shown);
  const B = PICS[i0 + 1], live = B === porch.canvas;
  let covered = false;
  if (changing && mode !== 'fade' && fx && fx.active()) {
    // the live picture: one snapshot serves the drawing (it is hidden under the sheet, so it stops painting), and from
    // u 0.85 it paints and uploads every frame, so the end of the wash is the live picture itself
    let fresh = true;
    if (live) { fresh = !snap || u > .85; if (fresh) porch.paint(t); snap = true; }
    covered = fx.draw(PICS[i0], B, u, { fresh });
  }
  if (!changing || !live) snap = false;
  if (!covered && fx) fx.hide();
  const f = changing && !covered ? fadeOf(u) : 0;   // no canvas: the cross-fade
  PICS.forEach((p, i) => {
    const o = i === on ? 1 : changing && i === i0 + 1 ? f : 0;
    const os = o >= 1 ? '1' : o.toFixed(3);
    if (p.style.opacity !== os) { p.style.opacity = os; p.style.visibility = o > 0 ? 'visible' : 'hidden'; p.setAttribute('aria-hidden', String(i !== on)); }
  });
  if ((on === n - 1 && !changing) || (live && changing && !covered)) porch.paint(t);   // on show: the live picture runs
  // the words: each cabin's card out and the next in around the middle of its change (while the sheet is dark)
  const kc = Math.min(shown, n - 2);
  cards.forEach((c, i) => { const o = clamp(1 - Math.abs(kc - i) * 2.2); c.style.opacity = o.toFixed(3); c.style.translate = `0 ${((i - kc) * 26).toFixed(1)}px`; c.style.visibility = o < .01 ? 'hidden' : 'visible'; });
  tabs.forEach((b, i) => { b.style.setProperty('--f', clamp(1 - Math.abs(shown - i)).toFixed(3)); const cur = i === Math.round(Math.min(shown, 2)); if (b.hasAttribute('aria-current') !== cur) { if (cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); } });
  // into the live picture: the cabins' words step back while the sheet is dark, the porch's own words arrive at the end
  const u3 = clamp(shown - (n - 2)), w = ss(.42, .8, u3), wi = ss(.9, 1, u3);
  block.style.opacity = (1 - w).toFixed(3); block.style.visibility = w >= 1 ? 'hidden' : 'visible';
  block.style.marginTop = w > 0 ? `${(-18 * w).toFixed(1)}px` : '';
  inside.style.opacity = wi.toFixed(3); inside.style.visibility = wi > 0 ? 'visible' : 'hidden'; inside.setAttribute('aria-hidden', String(wi < .5));
  shade.style.opacity = (1 - .45 * ss(.5, .9, u3)).toFixed(3);
  const ni = Math.round(Math.min(shown, 2));
  if (name.dataset.i !== String(ni)) { name.dataset.i = String(ni); name.innerHTML = `<b>${NAMES[ni][0]}</b>${NAMES[ni][1]}`; }
  name.style.opacity = (1 - ss(.3, .6, u3)).toFixed(3);
  stops.style.setProperty('--p', (shown / (n - 1)).toFixed(4));
  root.style.setProperty('--cv', covered ? '1' : '0');
  Object.assign(D, { i0, u: changing ? u : 0, live: covered, picture: on });
  if (xray) xrayRead(i0, u, changing, covered);
}

const xr = $('#xr'), xread = $('#xread'), head = xr.querySelector('.head');
const LBL = ['30', '50', '80', 'inside'];
function xrayRead(i0, u, changing, covered) {
  head.style.setProperty('--u', (changing ? u : 0).toFixed(3));
  xread.textContent = `canvas ${covered ? 'on' : 'hidden'} · ${D.draws} draws · u ${(changing ? u : 0).toFixed(2)} · ${changing ? `${LBL[i0]} to ${LBL[i0 + 1]}` : `at rest on ${LBL[Math.round(shown)]}`}`;
}

let lastT = null;
function tick(now) {
  const dt = lastT === null ? 0 : Math.min(.1, (now - lastT) / 1000); lastT = now;
  if (clock) {
    const p = Math.max(0, (now - clock.t0) / 1000 / clock.per), d = clock.to - clock.from;
    shown = clock.from + Math.sign(d) * Math.min(Math.abs(d), p);
    if (shown === clock.to) { clock = null; syncScroll(shown); }
  } else {
    target = kOfScroll(scrollY);
    if (RM) shown = target;
    else { shown += (target - shown) * (1 - Math.exp(-dt / EASE)); if (Math.abs(target - shown) < 1e-4) shown = target; }
  }
  render(now / 1000);
  requestAnimationFrame(tick);
}

// ---- controls ----
const note = $('#note');
const NOTES = {
  drawn: 'Drawn: 0.38 of a screen of scroll per photo, 0.78 into the live canvas, and the shader eases it. At rest the canvas is hidden and the real photo shows.',
  cream: 'Cream sheet, the first Drawn (rebuilt from the journal): a paper sheet like the hero\'s drawing. The white words on the left vanish on it.',
  fade: 'Cross-fade, the page before: the next photo fades in over the one on show, squeezed into the middle of the step. Clean, and very common.',
};
const XNOTE = ' X-ray: the whole edge drawing, faint ahead of the front. The red hairline is the front, the blue is the wash.';
const slowBtn = $('#slow'), xrayBtn = $('#xray');
function setNote() { note.textContent = (RM ? 'Reduced motion: the photos cross-fade with the scroll, no drawing. ' : '') + NOTES[mode] + (xray ? XNOTE : ''); }
function setMode(v, again = true) {
  mode = RM || (v !== 'fade' && fx && !fx.active()) ? 'fade' : v; D.mode = mode;
  fx?.setCream(mode === 'cream');
  document.querySelectorAll('input[name=mode]').forEach((r) => { r.checked = r.value === mode; });
  setNote(); if (again) replay();
}
function setSlow(on) { slow = on; slowBtn.setAttribute('aria-pressed', String(on)); }
function setXray(on) { xray = on; xrayBtn.setAttribute('aria-pressed', String(on)); root.classList.toggle('xray', on); xr.hidden = !on; fx?.setXray(on); setNote(); }
function replay() { if (RM) { syncScroll(0); return; } clock = null; syncScroll(0); root.classList.remove('scrolled'); play(1, 350); }
$('#replay').addEventListener('click', replay);
slowBtn.addEventListener('click', () => { setSlow(slowBtn.getAttribute('aria-pressed') !== 'true'); replay(); });
xrayBtn.addEventListener('click', () => setXray(xrayBtn.getAttribute('aria-pressed') !== 'true'));
document.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', () => setMode(r.value)));
tabs.forEach((b) => b.addEventListener('click', () => { if (RM) { syncScroll(+b.dataset.k); return; } play(+b.dataset.k); }));

// the hook for checks and recordings
const D = window.__demo = {
  ready: null, warm: false, PLAN, CLOCK, mode, i0: 0, u: 0, live: false, picture: 0,
  get k() { return shown; }, get target() { return target; }, get draws() { return fx ? fx.stats.draws : 0; },
  get clock() { return !!clock; }, get liveFrames() { return porch.frames; }, canvas: fx ? fx.canvas : null, pictures: PICS,
  scrollFor, kOfScroll, play, replay,
  probe: (i0, u) => (fx ? fx.probe(PICS[i0], PICS[i0 + 1], u, true) : null),
};
setSlow(slow); setMode(mode, false);
if (Q.get('xray') === '1') setXray(true);

// ---- start: the 30 at rest, the pictures warmed (decoded, uploaded, the shader compiled and drawn once, hidden),
// then one change plays on its own so the first screen shows it. The scroll takes over at the first touch. ----
scrollTo({ top: 0, behavior: 'instant' });
requestAnimationFrame(tick);
(async () => {
  await Promise.all(pics.map((im) => im.decode().catch(() => {})));
  porch.paint(0);
  if (fx) await fx.warm(pics);
  D.warm = true;
  if (RM || Q.get('auto') === '0' || mode === 'fade' && !fx?.active()) { D.ready = performance.now(); return; }
  await new Promise((r) => setTimeout(r, 500));   // the 30 rests for a moment first
  if (!clock && Math.abs(scrollY - prog) <= 2) { play(1); D.ready = clock.t0; } else D.ready = performance.now();
})();
