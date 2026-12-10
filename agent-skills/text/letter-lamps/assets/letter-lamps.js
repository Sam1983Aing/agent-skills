// Letter Lamps: a word hung as lamps over a table. Each letter is an opal glass lamp on a springy cord. Pull one down
// and it brightens with the pull like a dimmer, and its brightness alone decides which words of its quote are lit,
// nearest the middle of its pool of light first. Let go past half way and it stays on, short of that it springs back.
//
//   import { createLetterLamps } from './letter-lamps/assets/letter-lamps.js'
//   const lamps = createLetterLamps(document.querySelector('.room'), { word: 'TAFEL', labels, places, current: 2 })
//
// Vanilla JavaScript, DOM and CSS clip-path, plus one optional WebGL2 shader for the room light (room-light.js).
// Extracted from TAFEL - By a Thread (Neuform UIs, 9 December 2026). See SKILL.md for the numbers and the why.

import { GLYPHS, inset, clipOf } from './glyphs.js';
import { createRoomLight, MAX_LAMPS } from './room-light.js';

/* The approved numbers. Change them through options, not here. */
export const DEFAULTS = {
  stroke: .21,           // letter stroke, in units (the letter height is 1.22 units wide screen, 1.5 phone)
  gap: [.22, .5],        // space between letters, in units: narrow (< 640 px), otherwise
  tall: [1.5, 1.22],     // letter height in units: narrow, otherwise
  spring: 44,            // the cord's stiffness (1/s²). A lamp let go bounces three or four times
  damp: 4,               // the cord's damping (1/s)
  cordScale: .0055,      // metres of pendulum per px of cord: a longer cord swings slower (about 2.5 s on a desktop)
  swingDamp: .9,         // pendulum damping (1/s)
  swingMax: .14,         // the most a lamp may swing, radians (8°)
  air: .017,             // the draft that keeps every lamp moving a little, radians
  bobPeriods: [5.4, 6.3, 5.8, 6.8, 6.1, 5.6, 6.5, 6.0],   // seconds, one per lamp, so they never bob together
  bobScale: .03,         // bob amplitude as a share of the letter height (at least 1.4 px)
  dimmer: .75,           // how bright a lamp gets from the pull alone, at full reach. Selection takes it to 1
  keepAt: .5,            // let go below this share of the reach and the lamp springs back off
  reveal: [.62, .38],    // a word lights from brightness d × .62 over the next .38 (d = its distance from the pool's middle, 0 to 1)
  stretchX: 1.7,         // distances are measured in a pool squashed this much sideways, the shape of the light
  handover: [.36, .14, .5],   // the lit quote is gone once another lamp reaches .36. A pulled lamp's quote starts at .14 and is full by .64
  warmUp: 1050,          // ms for a selected lamp to come to full brightness (after a 140 ms beat)
  quoteWidth: [360, 440] // the quote's measure: below 1024 px, otherwise
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const n = (v) => Math.round(v * 100) / 100;
const soft = (k) => 1 - Math.pow(1 - k, 3);
const linear = (k) => k;
const settle = (k) => (k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(7 * k));    /* a weight on a cord: a drop, a small settle */
const fall = (k) => k * k * k;

const CSS = `
.ll-room { position: relative; isolation: isolate; --ll-cord: #cf5833; --ll-cord-dark: #7d2f1b; --ll-cord-mid: #a8412a; --ll-focus: #f3efe7; }
.ll-ceiling { position: absolute; top: 0; left: 0; right: 0; height: 0; z-index: 2; pointer-events: none; }
.ll-rose { position: absolute; top: 0; border-radius: 0 0 50% 50% / 0 0 100% 100%;
  background: linear-gradient(90deg, #2c2210 0%, #6b5229 22%, #c3a061 44%, #7a5d2d 66%, #2a200e 100%);
  box-shadow: 0 2px 2px rgba(0, 0, 0, .35), 0 6px 14px rgba(0, 0, 0, .3); }
.ll-lamp { --lit: 0; --near: 0; --ls: 0; --rs: 0; --s: 20px; --depth: 4px; --dx: 0px;
  position: absolute; top: 0; left: 0; display: block; padding: 0; border: 0; background: none; color: inherit; font: inherit;
  cursor: grab; touch-action: none; will-change: transform; -webkit-tap-highlight-color: transparent; }
.ll-lamp:active { cursor: grabbing; }
.ll-lamp:focus { outline: 0; }
.ll-lamp:focus-visible { outline: 2px solid var(--ll-focus); outline-offset: 12px; border-radius: 6px; }
.ll-cord { position: absolute; border-radius: 2px;
  background: repeating-linear-gradient(152deg, var(--ll-cord-dark) 0 1.2px, var(--ll-cord) 1.2px 2.4px, var(--ll-cord-mid) 2.4px 3.6px); }
.ll-cord::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgb(255 222 176 / 0) 50%, rgb(255 222 176 / calc(var(--lit) * .7))); }
.ll-cap { position: absolute; overflow: hidden; border-radius: 45% 45% 1px 1px / 70% 70% 1px 1px;
  background: linear-gradient(90deg, #35280f 0%, #6f5428 20%, #a8864a 46%, #6e532a 74%, #2f230d 100%); }
.ll-cap::before { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgb(255 214 150 / 0) 30%, rgb(255 222 168 / calc(var(--lit) * .85))); }
.ll-cap::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 1px; background: rgba(10, 8, 4, .55); }
.ll-glint { position: absolute; top: 0; bottom: 0; left: 30%; width: 40%; will-change: transform;
  background: radial-gradient(ellipse 50% 80% at 50% 30%, rgba(255, 243, 210, .95), rgba(255, 226, 160, .32) 48%, rgba(255, 226, 160, 0) 78%); }
.ll-body { position: absolute; inset: 0; }
.ll-side, .ll-glyph, .ll-core { position: absolute; inset: 0; display: block; }
.ll-side { transform: translate(var(--dx), var(--depth));
  background: linear-gradient(90deg, #3a2c12 0%, #85663a 16%, #c9a865 30%, #7a5d2f 47%, #b99550 66%, #4a3717 100%); }
.ll-side::after { content: ""; position: absolute; inset: 0; opacity: var(--lit);
  background: linear-gradient(90deg, #a77a35, #ffe2a3 35%, #e7b867 60%, #ffdc98 80%, #9a6e2c); }
.ll-glyph { background: linear-gradient(180deg, #fffdf7, #fff0d4); }
.ll-glyph::before { content: ""; position: absolute; inset: 0; opacity: calc(1 - var(--lit));
  background: linear-gradient(180deg, #e9e5dd 0%, #bdb8af 55%, #938f88 100%); }
.ll-core { background: radial-gradient(ellipse 72% 62% at 50% 44%, #fffdf9 0%, #fff4e0 34%, #ffe3b4 72%, #ffd08e 100%); }
.ll-core::before { content: ""; position: absolute; inset: 0;
  background:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.25' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 .36 0 0 0 -.18'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23f)'/%3E%3C/svg%3E"),
    radial-gradient(ellipse 80% 55% at 50% 30%, rgba(255, 255, 255, .14), rgba(255, 255, 255, 0) 70%),
    linear-gradient(180deg, #aca79f 0%, #95918a 52%, #7e7a74 100%);
  opacity: calc(1 - var(--lit) - var(--near) * (1 - var(--lit)) * .26); }
.ll-core::after { content: ""; position: absolute; inset: 0;
  background:
    linear-gradient(90deg, rgb(255 204 140 / calc(var(--ls) * .85)) 0, rgb(255 204 140 / calc(var(--ls) * .3)) calc(var(--s) * .4), rgb(255 204 140 / 0) calc(var(--s) * 1.2)),
    linear-gradient(270deg, rgb(255 204 140 / calc(var(--rs) * .85)) 0, rgb(255 204 140 / calc(var(--rs) * .3)) calc(var(--s) * .4), rgb(255 204 140 / 0) calc(var(--s) * 1.2)),
    linear-gradient(114deg, rgb(255 255 255 / 0) 32%, rgb(255 255 255 / calc(.17 * (1 - var(--lit)))) 44%, rgb(255 255 255 / 0) 55%); }
.ll-place { --mx: 50%; --my: 50%; --rx: 300px; --ry: 120px; position: absolute; top: 50%; left: 0; width: 400px; margin: 0;
  visibility: hidden; transform: translateY(-50%);
  -webkit-mask-image: radial-gradient(var(--rx) var(--ry) at var(--mx) var(--my), #000 0%, #000 60%, transparent 100%);
  mask-image: radial-gradient(var(--rx) var(--ry) at var(--mx) var(--my), #000 0%, #000 60%, transparent 100%); }
.ll-place[aria-hidden="true"] { pointer-events: none; }
.ll-w { display: inline-block; }
.ll-w, .ll-caption { opacity: 0; }
.ll-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.ll-front { display: none; }
.ll-xray .ll-place { -webkit-mask-image: none; mask-image: none; }
.ll-xray .ll-w { position: relative; outline: 1px dashed rgb(211 90 51 / .55); outline-offset: 1px; }
.ll-xray .ll-w::after { content: attr(data-d); position: absolute; left: 50%; top: 100%; transform: translateX(-50%); margin-top: -3px;
  font: 600 9.5px/1 ui-monospace, Menlo, monospace; color: #d35a33; opacity: 1; letter-spacing: 0; white-space: nowrap; }
.ll-xray .ll-front { display: block; position: absolute; border: 1.5px dashed #d35a33; border-radius: 50%; pointer-events: none; transform: translate(-50%, -50%); }
.ll-xray .ll-lamp::after { content: attr(data-lit); position: absolute; left: 50%; top: 100%; margin-top: 18px; transform: translateX(-50%);
  padding: 2px 6px; border-radius: 4px; background: rgb(211 90 51 / .92); color: #fff; font: 600 11px/1.2 ui-monospace, Menlo, monospace; white-space: nowrap; }
.ll-xray .ll-reach { display: block; }
.ll-reach { display: none; position: absolute; height: 0; border-top: 1px dashed rgb(243 239 231 / .5); pointer-events: none; }
.ll-reach::after { content: attr(data-label); position: absolute; left: 6px; top: 4px; font: 600 10px/1 ui-monospace, Menlo, monospace; color: rgb(243 239 231 / .7); white-space: nowrap; }
@media (max-width: 639px) { .ll-xray .ll-lamp::after { margin-top: 14px; padding: 1px 4px; font-size: 9px; } }
`;

function installCSS() {
  if (document.getElementById('ll-style')) return;
  const style = document.createElement('style');
  style.id = 'll-style';
  style.textContent = CSS;
  document.head.appendChild(style);
}

/* Each quote is split into words, so the light can reach them one at a time. Screen readers get the sentence whole. */
function splitWords(quote) {
  const text = quote.textContent.replace(/\s+/g, ' ').trim();
  quote.textContent = '';
  const whole = document.createElement('span');
  whole.className = 'll-sr';
  whole.textContent = text;
  const shown = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  quote.append(whole, shown);
  return text.split(/(\s+)/).filter(Boolean).map((token) => {
    if (/^\s+$/.test(token)) { shown.appendChild(document.createTextNode(' ')); return null; }
    const span = document.createElement('span');
    span.className = 'll-w';
    span.textContent = token;
    shown.appendChild(span);
    return { el: span, d: 0, v: 0 };
  }).filter(Boolean);
}

export function createLetterLamps(room, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const glyphs = { ...GLYPHS, ...(opts.shapes || {}) };
  const letters = [...(opts.letters || opts.word || '')].filter((c) => c.trim()).map((c) => c.toUpperCase());
  if (!letters.length) throw Error('Letter Lamps: pass word or letters');
  if (letters.length > MAX_LAMPS) throw Error('Letter Lamps: at most ' + MAX_LAMPS + ' letters');
  for (const c of letters) if (!glyphs[c]) throw Error('Letter Lamps: no shape for "' + c + '". The skill ships ' + Object.keys(GLYPHS).join('') + '. Pass shapes: { ' + c + ': { share, hang, shape } }');

  const root = document.documentElement;
  const reduced = opts.reduced ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wall = opts.wall || room.querySelector('.wall');
  const cloth = opts.cloth || room.querySelector('.cloth');
  const places = [...(opts.places || cloth.querySelectorAll('figure'))];
  const names = [...(opts.names || [])];
  const thread = opts.thread || null;
  const labels = opts.labels || letters.map((c, i) => 'The letter ' + c + ', lamp ' + (i + 1));
  if (places.length !== letters.length) throw Error('Letter Lamps: one place (figure) per letter, found ' + places.length);

  installCSS();
  room.classList.add('ll-room');

  /* The ceiling roses the cords hang from, and the lamps themselves. */
  const ceiling = document.createElement('div');
  ceiling.className = 'll-ceiling';
  ceiling.setAttribute('aria-hidden', 'true');
  room.appendChild(ceiling);
  wall.setAttribute('role', 'tablist');

  const stage = { base: 1 };
  const lamps = letters.map((letter, index) => {
    const place = places[index];
    if (!place.id) place.id = 'll-place-' + index;
    const el = document.createElement('button');
    el.className = 'll-lamp';
    el.type = 'button';
    el.setAttribute('role', 'tab');
    el.setAttribute('aria-controls', place.id);
    el.setAttribute('aria-label', labels[index]);
    el.innerHTML = '<span class="ll-cord"></span><span class="ll-cap"><span class="ll-glint"></span></span><span class="ll-body"><span class="ll-side"></span><span class="ll-glyph"><span class="ll-core"></span></span></span>';
    wall.appendChild(el);
    const reachMark = document.createElement('span');
    reachMark.className = 'll-reach';
    reachMark.setAttribute('aria-hidden', 'true');
    wall.appendChild(reachMark);
    const rose = document.createElement('span');
    rose.className = 'll-rose';
    ceiling.appendChild(rose);
    place.classList.add('ll-place');
    place.setAttribute('role', 'tabpanel');
    const words = splitWords(place.querySelector('blockquote') || place);
    const caption = place.querySelector('figcaption');
    if (caption) { caption.classList.add('ll-caption'); words.push({ el: caption, d: 1, v: 0, last: true }); }
    const front = document.createElement('span');
    front.className = 'll-front';
    front.setAttribute('aria-hidden', 'true');
    place.appendChild(front);
    return {
      el, place, words, rose, front, reachMark, letter,
      glyph: glyphs[letter],
      body: el.querySelector('.ll-body'), glyphEl: el.querySelector('.ll-glyph'), core: el.querySelector('.ll-core'),
      side: el.querySelector('.ll-side'), cord: el.querySelector('.ll-cord'), cap: el.querySelector('.ll-cap'), glint: el.querySelector('.ll-glint'),
      x: 0, w: 0, h: 0, s: 0, hang: 0, rx: 0, capW: 8, capH: 6, placeLeft: 0, mx: 0, my: 0, far: 1,
      drop: 1, lit: 0, near: 0, show: 0,
      pull: 0, pullTo: 0, pullV: 0, bob: 0,
      swing: 0, spin: 0, angle: 0,
      cx: 0, cy: 0, ty: 0, tilt: 0, poolX: 0,
      phase: index * 1.7 + .4,
      bobW: Math.PI * 2 / o.bobPeriods[index % o.bobPeriods.length],
      grab: null, dragged: false, brushed: 0
    };
  });

  let current = clamp(opts.current ?? 0, 0, lamps.length - 1);
  let firstTry = false, xray = false;
  let lastSize = '', arrived = false;
  let hangY = 80, reach = 60, clothMid = 0, ry = 100, wallTop = 0, arrivedAt = -1;
  lamps[current].lit = 1;

  /* The lamps' own clock, in ms. Slow motion scales it and the checks can hold it and step it. */
  let now = 0, paused = false;
  const api = { timeScale: 1 };

  /* Tweens write plain objects, apply() writes the page. */
  const tweens = [], timers = [];
  let raf = 0;
  function go(target, key, to, ms, ease, delay) {
    stop(target, key);
    if (reduced) { target[key] = to; wake(); return; }
    tweens.push({ target, key, to, ms, ease, at: now + (delay || 0), from: null });
    wake();
  }
  function stop(target, key) {
    for (let i = tweens.length - 1; i >= 0; i -= 1) if (tweens[i].target === target && tweens[i].key === key) tweens.splice(i, 1);
  }
  function later(ms, fn) { timers.push({ at: now + ms, fn }); wake(); }
  function step() {
    for (let i = tweens.length - 1; i >= 0; i -= 1) {
      const t = tweens[i];
      if (now < t.at) continue;
      if (t.from === null) t.from = t.target[t.key];
      const k = Math.min(1, (now - t.at) / Math.max(1, t.ms));
      t.target[t.key] = t.from + (t.to - t.from) * t.ease(k);
      if (k >= 1) tweens.splice(i, 1);
    }
    for (let i = timers.length - 1; i >= 0; i -= 1) if (now >= timers[i].at) timers.splice(i, 1)[0].fn();
  }

  const written = new WeakMap();
  function put(el, name, value) {
    const text = typeof value === 'number' ? String(Math.round(value * 1e4) / 1e4) : value;
    let cache = written.get(el);
    if (!cache) { cache = {}; written.set(el, cache); }
    if (cache[name] === text) return;
    cache[name] = text;
    if (name.charCodeAt(0) === 45) el.style.setProperty(name, text);
    else el.style[name] = text;
  }

  const sized = () => wall.clientWidth + 'x' + wall.clientHeight + 'x' + cloth.clientHeight + 'x' + (thread?.offsetParent?.clientWidth || 0) + 'x' + window.innerWidth;

  /* The active name wears the same thread as the cords. */
  function placeThread(instant) {
    const name = names[current];
    if (!name || !thread || !thread.offsetParent) return;
    const box = thread.offsetParent.getBoundingClientRect();
    const r = name.getBoundingClientRect();
    if (instant) thread.style.transition = 'none';
    thread.style.left = n(r.left - box.left) + 'px';
    thread.style.top = n(r.bottom - box.top - 1) + 'px';
    thread.style.width = n(r.width) + 'px';
    if (instant) { void thread.offsetWidth; thread.style.transition = ''; }
  }

  /* Hangs the lamps in a row and works out where each one's light lands on the cloth. */
  function layout() {
    lastSize = sized();
    const W = wall.clientWidth, wallH = wall.clientHeight;
    if (!W || !wallH) return;
    wallTop = wall.offsetTop;
    const wide = W >= 1024, narrow = W < 640;
    const m = wide ? clamp(W * .046, 32, 80) : clamp(W * .05, 20, 40);
    const gap = o.gap[narrow ? 0 : 1], tall = o.tall[narrow ? 0 : 1];
    const span = lamps.reduce((sum, l) => sum + l.glyph.share, 0) + gap * (lamps.length - 1);
    const unit = Math.max(16, Math.min((W - 2 * m) / span, wallH * .4 / tall));
    const h = unit * tall, s = unit * o.stroke;
    /* The cord takes the upper part of the wall. What is left below is how far a lamp can be pulled. */
    reach = Math.max(16, Math.min(h * .34, (wallH - h - 52) * .5));
    hangY = Math.max(40, (wallH - h - reach) * (narrow ? .58 : .45));
    const depth = Math.max(1.5, s * .12), rim = Math.max(1, s * .065);
    let x = (W - unit * span) / 2;
    lamps.forEach((lamp) => {
      lamp.w = lamp.glyph.share * unit;
      lamp.h = h;
      lamp.s = s;
      lamp.x = x;
      lamp.hang = lamp.glyph.hang(lamp.w, h, s);
      lamp.capW = Math.max(6, s * .52);
      lamp.capH = Math.max(4, s * .34);
      const st = lamp.el.style;
      st.left = n(lamp.x) + 'px';
      st.top = n(hangY) + 'px';
      st.width = n(lamp.w) + 'px';
      st.height = n(h) + 'px';
      st.transformOrigin = n(lamp.hang) + 'px ' + n(-hangY) + 'px';
      st.setProperty('--s', n(s) + 'px');
      st.setProperty('--depth', n(depth) + 'px');
      /* Seen from the middle of the room: lamps on the left show their right edge, and the other way round. */
      const off = (lamp.x + lamp.w / 2 - W / 2) / (W / 2);
      st.setProperty('--dx', n(clamp(-off * depth * .9, -depth, depth)) + 'px');
      const cordW = Math.max(1.4, s * .056);
      Object.assign(lamp.cord.style, { left: n(lamp.hang - cordW / 2) + 'px', width: n(cordW) + 'px', bottom: 'calc(100% + ' + n(lamp.capH - 1) + 'px)' });
      Object.assign(lamp.cap.style, { left: n(lamp.hang - lamp.capW / 2) + 'px', top: n(-lamp.capH) + 'px', width: n(lamp.capW) + 'px', height: n(lamp.capH) + 'px' });
      const roseW = Math.max(12, s * 1.05);
      Object.assign(lamp.rose.style, { left: n(wall.offsetLeft + lamp.x + lamp.hang - roseW / 2) + 'px', width: n(roseW) + 'px', height: n(Math.max(5, s * .26)) + 'px' });
      Object.assign(lamp.reachMark.style, { left: n(lamp.x - 6) + 'px', width: n(lamp.w + 12) + 'px', top: n(hangY + reach + h) + 'px' });
      lamp.reachMark.dataset.label = lamp === lamps[0] ? 'reach ' + Math.round(reach) + ' px' : '';   /* the same for every lamp, so said once */
      const polys = lamp.glyph.shape(lamp.w, h, s);
      const outline = clipOf(polys);
      lamp.glyphEl.style.clipPath = outline;
      lamp.side.style.clipPath = outline;
      lamp.core.style.clipPath = clipOf(inset(polys, rim));
      x += lamp.w + gap * unit;
    });

    const clothH = cloth.clientHeight;
    clothMid = cloth.offsetTop - wallTop + clothH * .48;
    ry = clothH * .62;
    const fw = Math.min(o.quoteWidth[wide ? 1 : 0], W - 2 * m);
    lamps.forEach((lamp) => {
      const cx = lamp.x + lamp.w / 2;
      const left = clamp(cx - fw / 2, m, W - m - fw);
      /* A pulled lamp's pool: wide enough for the letter, and stretched near the wall's ends so the whole quote stays in it. */
      const drop = clothMid - (hangY + reach + h);
      let rx = Math.max(lamp.w * 1.5, drop * .95 + lamp.w * .45, narrow ? W * .5 : 0);
      rx = Math.max(rx, Math.max(cx - left, left + fw - cx) / .62);
      lamp.rx = rx;
      lamp.placeLeft = left;
      const st = lamp.place.style;
      st.left = n(left) + 'px';
      st.width = n(fw) + 'px';
      st.setProperty('--mx', n(cx - left) + 'px');
      st.setProperty('--rx', n(rx) + 'px');
      st.setProperty('--ry', n(ry) + 'px');
    });
    /* Every word gets its distance from the middle of the light, so the light can reach the near ones first. */
    lamps.forEach((lamp) => {
      lamp.my = lamp.place.offsetHeight / 2 - clothH * .02;
      lamp.mx = lamp.x + lamp.w / 2 - lamp.placeLeft;
      lamp.place.style.setProperty('--my', n(lamp.my) + 'px');
      let far = 1;
      lamp.words.forEach((word) => {
        if (word.last) return;
        const el = word.el;
        word.d = Math.hypot((el.offsetLeft + el.offsetWidth / 2 - lamp.mx) / o.stretchX, el.offsetTop + el.offsetHeight / 2 - lamp.my);
        far = Math.max(far, word.d);
      });
      lamp.far = far * 1.08;
      lamp.words.forEach((word) => {
        if (!word.last) word.d /= lamp.far;
        word.el.dataset.d = word.d.toFixed(2);
      });
    });
    /* After a resize, a lamp at rest hangs at its new height. */
    if (arrived || reduced) {
      lamps.forEach((lamp, i) => {
        const queued = tweens.find((t) => t.target === lamp && t.key === 'pullTo');
        if (queued) queued.to = queued.to > 0 ? reach : 0;
        else lamp.pullTo = i === current ? reach : 0;
        if (reduced) lamp.pull = lamp.pullTo;
      });
    }
    placeThread(true);
  }

  /* Each lamp swings like a pendulum (a longer cord swings slower), rides a spring on its cord and bobs slowly.
     A little air keeps them moving. The first try (Pull a Lamp, v3) had no spring and no bob, a stiffer swing,
     and a pull that was tweened. */
  let clock = 0;
  function physics(dt) {
    clock += dt;
    lamps.forEach((lamp) => {
      if (reduced) {
        if (!lamp.grab) lamp.pull = lamp.pullTo;
        lamp.bob = 0;
        lamp.angle = 0;
        return;
      }
      if (!lamp.grab && !firstTry) {
        lamp.pullV += (-o.spring * (lamp.pull - lamp.pullTo) - o.damp * lamp.pullV) * dt;
        lamp.pull += lamp.pullV * dt;
      }
      lamp.bob = firstTry ? 0 : Math.max(1.4, lamp.h * o.bobScale) * Math.sin(clock * lamp.bobW + lamp.phase) * (.75 + .25 * Math.sin(clock * .17 + lamp.phase * 1.3)) * lamp.drop;
      const cord = (hangY + lamp.pull + lamp.h * .5) * (firstTry ? .0026 : o.cordScale);
      const w0 = Math.sqrt(9.81 / Math.max(cord, .3));
      lamp.spin += (-w0 * w0 * lamp.swing - (firstTry ? 1.1 : o.swingDamp) * lamp.spin) * dt;
      const max = firstTry ? .12 : o.swingMax;
      lamp.swing = clamp(lamp.swing + lamp.spin * dt, -max, max);
      const air = (firstTry ? .0085 : o.air) * Math.sin(w0 * .97 * clock + lamp.phase) * (.62 + .38 * Math.sin(clock * .19 + lamp.phase * 2));
      lamp.angle = (air + lamp.swing) * lamp.drop;
    });
  }
  const nudge = (lamp, amount) => { if (!reduced) lamp.spin = clamp(lamp.spin + amount, -.5, .5); };
  const kick = (lamp, amount) => { if (!reduced && !lamp.grab && !firstTry) lamp.pullV = clamp(lamp.pullV + amount, -900, 900); };

  /* Where each lamp really is this frame, worked out from its swing rather than read back from the page. */
  function pose(lamp) {
    lamp.ty = lamp.pull + lamp.bob - (1 - lamp.drop) * (hangY + lamp.h + 60);
    const px = lamp.x + lamp.hang, lx = lamp.w / 2 - lamp.hang, ly = hangY + lamp.ty + lamp.h / 2;
    const c = Math.cos(lamp.angle), sn = Math.sin(lamp.angle);
    lamp.cx = px + lx * c - ly * sn;
    lamp.cy = lx * sn + ly * c;
    lamp.tilt = -Math.tan(lamp.angle);
    lamp.poolX = lamp.cx + (clothMid - lamp.cy) * lamp.tilt;
  }

  function apply() {
    /* Only one quote is read at a time. Pulling another lamp down hands the table over: the lit quote leaves from
       its edges, the new one arrives from its middle. */
    const other = lamps.reduce((most, lamp, i) => (i === current ? most : Math.max(most, lamp.lit)), 0);
    const [hOut, hIn, hSpan] = o.handover, [rLo, rSpan] = o.reveal;
    lamps.forEach((lamp, index) => {
      pose(lamp);
      const deg = Math.round(lamp.angle * 57.29578 * 1000) / 1000;
      put(lamp.el, 'transform', 'rotate(' + deg + 'deg) translate3d(0,' + n(lamp.ty) + 'px,0)');
      put(lamp.cord, 'height', n(Math.max(0, hangY + lamp.ty - lamp.capH + 1)) + 'px');
      put(lamp.glint, 'transform', 'translate3d(' + n(clamp(-lamp.angle * lamp.capW * 9, -lamp.capW * .42, lamp.capW * .42)) + 'px,0,0)');
      put(lamp.el, '--lit', lamp.lit);
      put(lamp.el, '--near', lamp.near);
      put(lamp.el, '--ls', index > 0 ? lamps[index - 1].lit : 0);
      put(lamp.el, '--rs', index < lamps.length - 1 ? lamps[index + 1].lit : 0);
      /* The glow is a filter on the letter's parent, so it takes the letter's outline, not its box. */
      const k = Math.round(lamp.lit * 100) / 100, glow = [];
      if (k > .01) {
        glow.push('drop-shadow(0 0 ' + n(lamp.s * .22) + 'px rgba(255,240,212,' + n(.95 * k) + '))');
        glow.push('drop-shadow(0 0 ' + n(lamp.s * 1.15) + 'px rgba(255,186,112,' + n(.62 * k) + '))');
      }
      if (k < .99) glow.push('drop-shadow(0 ' + n(lamp.s * .3) + 'px ' + n(lamp.s * .5) + 'px rgba(8,9,10,' + n(.4 * (1 - k)) + '))');
      put(lamp.body, 'filter', glow.join(' '));

      /* The light reaches the nearest words first. Pulling a lamp partway lights part of its quote. */
      lamp.show = firstTry ? lamp.lit
        : index === current ? lamp.lit * (1 - clamp(other / hOut, 0, 1)) : clamp((lamp.lit - hIn) / hSpan, 0, 1);
      put(lamp.place, 'visibility', lamp.show > .003 ? 'visible' : 'hidden');
      if (lamp.show > .003 || lamp.words[0].v > 0) {
        lamp.words.forEach((word) => {
          let v;
          if (firstTry) v = Math.round(lamp.lit * 100) / 100;                       /* v3: the whole quote fades as one */
          else {
            v = clamp((lamp.show - word.d * rLo) / rSpan, 0, 1);
            v = Math.round(v * v * (3 - 2 * v) * 100) / 100;
          }
          word.v = v;
          put(word.el, 'opacity', v);
          put(word.el, 'filter', v > .98 || firstTry ? 'none' : 'blur(' + n((1 - v) * 6) + 'px)');
          put(word.el, 'transform', v > .98 || firstTry ? 'none' : 'translateY(' + n((1 - v) * 5) + 'px)');
        });
      }
      /* The light on the cloth follows the swing, and the quote is lit where it falls. */
      put(lamp.place, '--mx', Math.round((lamp.poolX - lamp.placeLeft) * 2) / 2 + 'px');
      if (xray) {
        lamp.el.dataset.lit = 'lit ' + lamp.lit.toFixed(2);
        /* The ring passes through the words that are half lit: v = .5 where d = (show - rSpan / 2) / rLo. */
        const r = clamp((lamp.show - rSpan / 2) / rLo, 0, 1.6) * lamp.far;
        put(lamp.front, 'left', n(lamp.mx) + 'px');
        put(lamp.front, 'top', n(lamp.my) + 'px');
        put(lamp.front, 'width', n(2 * r * o.stretchX) + 'px');
        put(lamp.front, 'height', n(2 * r) + 'px');
        put(lamp.front, 'opacity', lamp.show > .003 && !firstTry ? 1 : 0);
      }
    });
    put(room, '--ll-base', stage.base);
  }

  /* The room light, when there is a canvas and WebGL2. */
  const light = opts.canvas ? createRoomLight(opts.canvas, opts.light) : null;
  const setGL = (on) => room.classList.toggle('no-gl', !on);
  setGL(!!light);
  if (light) light.onChange = (on) => { setGL(on); wake(); };
  function draw() {
    if (!light || light.lost) return;
    const frameLamps = lamps.map((lamp) => {
      const bottom = lamp.cy + lamp.h / 2;
      const fallTo = Math.max(20, clothMid - bottom);
      const close = clamp(Math.pow((clothMid - (hangY + reach + lamp.h)) / fallTo, 1.1), .55, 1.5);
      return {
        cx: lamp.cx, cy: wallTop + lamp.cy, hw: lamp.w / 2, hh: lamp.h / 2,
        poolX: lamp.poolX, poolR: lamp.rx * clamp(Math.sqrt(1 / close), .8, 1.3),
        power: lamp.lit * clamp(lamp.drop, 0, 1) * close, bottom: wallTop + bottom, tilt: lamp.tilt
      };
    });
    light.draw({
      table: cloth.offsetTop, front: cloth.offsetTop + cloth.offsetHeight,
      breath: reduced ? 1 : 1 + .03 * Math.sin(now / 1000 * Math.PI * 2 / 7.5), lamps: frameLamps
    });
  }

  /* The loop runs while the room is on screen, because the lamps never quite stop moving. */
  let visible = true, last = 0;
  function tick(ms) { now += ms; step(); physics(ms / 1000); }
  function frame(t) {
    raf = 0;
    const real = last ? Math.min(40, t - last) : 16;
    last = t;
    if (sized() !== lastSize) layout();
    if (!paused) tick(real * api.timeScale);
    apply();
    draw();
    if (!reduced && visible && !document.hidden) wake();
    else if (tweens.length || timers.length) wake();
    else last = 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  /* Switching a lamp on: it is pulled down on its springy cord and lights, the one that was on rides back up. */
  function lightUp(index, delay) {
    lamps.forEach((lamp, i) => {
      const on = i === index;
      go(lamp, 'lit', on ? 1 : 0, on ? o.warmUp : 420, soft, (delay || 0) + (on ? 140 : 0));
      if (firstTry) go(lamp, 'pull', on ? reach : 0, on ? 1100 : 1300, settle, delay || 0);
      else go(lamp, 'pullTo', on ? reach : 0, 1, linear, delay || 0);
      if (on) go(lamp, 'near', 0, 240, soft, delay);
    });
  }

  function select(index, focus) {
    const next = clamp(index, 0, lamps.length - 1);
    if (next !== current) {
      const was = current;
      current = next;
      lamps.forEach((lamp, i) => {
        lamp.el.setAttribute('aria-selected', String(i === next));
        lamp.el.tabIndex = i === next ? 0 : -1;
        lamp.place.setAttribute('aria-hidden', String(i !== next));
      });
      names.forEach((name, i) => {
        name.classList.toggle('on', i === next);
        if (i === next) name.setAttribute('aria-current', 'true');
        else name.removeAttribute('aria-current');
      });
      placeThread(false);
      if (arrived) {
        lightUp(next, 0);
        nudge(lamps[next], next > was ? .1 : -.1);
        nudge(lamps[was], next > was ? -.06 : .06);
      } else {
        lamps.forEach((lamp, i) => { lamp.lit = i === next ? lamp.lit : 0; });
      }
      opts.onSelect?.(next);
    }
    if (focus) lamps[next].el.focus({ preventScroll: true });
  }
  lamps.forEach((lamp, i) => {
    lamp.el.setAttribute('aria-selected', String(i === current));
    lamp.el.tabIndex = i === current ? 0 : -1;
    lamp.place.setAttribute('aria-hidden', String(i !== current));
  });
  names.forEach((name, i) => {
    name.setAttribute('aria-controls', lamps[i]?.place.id || '');
    name.classList.toggle('on', i === current);
    if (i === current) name.setAttribute('aria-current', 'true');
  });

  /* Pull a lamp down by hand. It brightens as it comes down, like a dimmer, and stays on if you pull it far enough. */
  lamps.forEach((lamp, index) => {
    lamp.el.addEventListener('pointerdown', (event) => {
      if (!arrived || event.button > 0) return;
      lamp.grab = { id: event.pointerId, x: event.clientX, y: event.clientY, pull: lamp.pull, lx: event.clientX, t: performance.now() };
      lamp.dragged = false;
      try { lamp.el.setPointerCapture(event.pointerId); } catch (error) { /* a stale pointer id throws */ }
    });
    lamp.el.addEventListener('pointermove', (event) => {
      const grab = lamp.grab;
      if (!grab || grab.id !== event.pointerId) return;
      const dy = event.clientY - grab.y;
      if (Math.abs(dy) > 5 || Math.abs(event.clientX - grab.x) > 5) lamp.dragged = true;
      if (!lamp.dragged) return;
      let pull = grab.pull + dy;
      if (pull > reach) pull = reach + (pull - reach) * .3;     /* past the reach the cord resists */
      pull = clamp(pull, -8, reach * 1.5);
      const t = performance.now();
      const v = (pull - lamp.pull) / Math.max(.008, (t - grab.t) / 1000);
      lamp.pullV = clamp(lamp.pullV * .5 + v * .5, -900, 900);
      grab.t = t;
      stop(lamp, 'pull');
      lamp.pull = pull;
      if (index !== current) {
        stop(lamp, 'lit');
        lamp.lit = clamp(lamp.pull / reach, 0, 1) * o.dimmer;
      }
      nudge(lamp, (event.clientX - grab.lx) * -.0015);
      grab.lx = event.clientX;
      wake();
    });
    const release = (event) => {
      const grab = lamp.grab;
      if (!grab || grab.id !== event.pointerId) return;
      lamp.grab = null;
      if (!lamp.dragged) return;
      if (index !== current && lamp.pull > reach * o.keepAt) select(index, false);
      else {
        if (index !== current) go(lamp, 'lit', 0, 380, soft, 0);
        if (firstTry) go(lamp, 'pull', lamp.pullTo, 1300, settle, 0);
        nudge(lamp, .05);
      }
    };
    lamp.el.addEventListener('pointerup', release);
    lamp.el.addEventListener('pointercancel', release);
    lamp.el.addEventListener('click', () => {
      if (lamp.dragged) { lamp.dragged = false; return; }
      if (index === current) { nudge(lamp, .07); kick(lamp, 150); }
      select(index, false);
    });
    lamp.el.addEventListener('pointerenter', (event) => {
      if (arrived && event.pointerType === 'mouse' && index !== current) go(lamp, 'near', 1, 260, soft, 0);
    });
    lamp.el.addEventListener('pointerleave', () => go(lamp, 'near', 0, 380, soft, 0));
    lamp.el.addEventListener('keydown', (event) => {
      let next = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = index + 1;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = index - 1;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = lamps.length - 1;
      if (next === null) return;
      event.preventDefault();
      select(next, true);
    });
  });

  /* Pointing at a name makes that person's lamp dip on its cord, like a nod. Clicking it switches the lamp on. */
  names.forEach((name, index) => {
    if (!lamps[index]) return;
    const greet = () => {
      if (!arrived) return;
      kick(lamps[index], 140);
      if (index !== current) go(lamps[index], 'near', 1, 260, soft, 0);
    };
    const part = () => go(lamps[index], 'near', 0, 380, soft, 0);
    name.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') greet(); });
    name.addEventListener('pointerleave', part);
    name.addEventListener('focus', greet);
    name.addEventListener('blur', part);
    name.addEventListener('click', () => select(index, false));
  });

  /* Brushing past a lamp with the cursor sets it swinging the way you moved. */
  let bx = null, bt = 0;
  wall.addEventListener('pointermove', (event) => {
    if (!arrived || event.pointerType !== 'mouse') return;
    const t = performance.now();
    if (bx !== null && t - bt < 80) {
      const vx = (event.clientX - bx) / Math.max(1, t - bt);
      lamps.forEach((lamp) => {
        if (lamp.grab || t - lamp.brushed < 350) return;
        const r = lamp.el.getBoundingClientRect();
        if (event.clientX > r.left && event.clientX < r.right && event.clientY > r.top && event.clientY < r.bottom) {
          lamp.brushed = t;
          nudge(lamp, clamp(-vx * .09, -.14, .14));
          kick(lamp, Math.min(90, Math.abs(vx) * 60));
        }
      });
    }
    bx = event.clientX;
    bt = t;
  });

  window.addEventListener('resize', () => { layout(); wake(); });
  if (reduced) setInterval(() => { if (sized() !== lastSize) wake(); }, 400);

  /* Until the room is seen the lamps wait above the ceiling. */
  layout();
  if (!reduced) {
    stage.base = 0;
    lamps.forEach((lamp) => { lamp.drop = 0; lamp.lit = 0; lamp.pull = 0; lamp.pullTo = 0; });
  }
  apply();
  room.classList.add('ll-live');
  root.classList.remove('arriving');
  wake();

  /* When it comes into view the lamps are lowered on their cords, then the current one is pulled down and lights. */
  function arrive() {
    if (arrived) return;
    arrived = true;
    arrivedAt = now;
    layout();
    if (!reduced) {
      lamps.forEach((lamp, index) => {
        go(lamp, 'drop', 1, 1500, settle, 120 + index * 110);
        lamp.spin = (index % 2 ? 1 : -1) * .05;
      });
      const lightAt = 120 + (lamps.length - 1) * 110 + 1100;
      lightUp(current, lightAt);
      go(stage, 'base', 1, 900, soft, lightAt + 500);
    }
    opts.onArrive?.();
    wake();
  }

  const fonts = opts.fonts || (document.fonts?.ready ?? Promise.resolve());
  const ready = Promise.race([Promise.resolve(fonts).catch(() => {}), new Promise((resolve) => setTimeout(resolve, 1400))]);
  ready.then(() => { layout(); wake(); });
  document.fonts?.ready?.then(() => { layout(); wake(); });
  const seen = new Promise((resolve) => {
    if (opts.arrive === 'now' || !('IntersectionObserver' in window)) { resolve(); return; }
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { watch.disconnect(); resolve(); }
    }, { threshold: .3 });
    watch.observe(wall);
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) wake();
    }).observe(room);
  }
  Promise.all([ready, seen]).then(arrive, arrive);

  /* The API. Accessors are copied as accessors (Object.assign would copy their values once). */
  Object.defineProperties(api, Object.getOwnPropertyDescriptors({
    get current() { return current; },
    get arrived() { return arrived; },
    select: (i) => select(i, false),
    /* Lamps rise into the ceiling, then come down again as they did on arrival. */
    replay() {
      if (reduced || !arrived) return;
      arrived = false;
      lamps.forEach((lamp, i) => {
        lamp.grab = null;
        go(lamp, 'drop', 0, 560, fall, i * 50);
        go(lamp, 'lit', 0, 320, soft, 0);
        go(lamp, 'near', 0, 200, soft, 0);
        stop(lamp, 'pull');
        lamp.pullTo = 0;
      });
      go(stage, 'base', 0, 400, soft, 0);
      later(900, () => {
        lamps.forEach((lamp) => { lamp.pull = 0; lamp.pullV = 0; lamp.swing = 0; lamp.spin = 0; });
        arrive();
      });
    },
    get firstTry() { return firstTry; },
    set firstTry(on) {
      on = !!on;
      if (on === firstTry) return;
      firstTry = on;
      lamps.forEach((lamp) => {
        lamp.pullV = 0;
        if (on) go(lamp, 'pull', lamp.pullTo, 700, settle, 0);
        else stop(lamp, 'pull');
        lamp.words.forEach((word) => { written.get(word.el) && delete written.get(word.el).filter; });
      });
      wake();
    },
    get xray() { return xray; },
    set xray(on) { xray = !!on; room.classList.toggle('ll-xray', xray); wake(); },
    /* Hooks for checks and recordings: hold the clock, step it, read the state. */
    debug: {
      pause(on = true) { paused = on; wake(); },
      advance(ms) {
        for (let left = ms; left > 0; left -= 1000 / 60) tick(Math.min(1000 / 60, left));
        apply();
        draw();
      },
      state: () => ({
        now, arrivedAt, current, arrived, reach, hangY, firstTry,
        lamps: lamps.map((l) => ({ letter: l.letter, lit: l.lit, pull: l.pull, pullTo: l.pullTo, ty: l.ty, bob: l.bob, angle: l.angle, drop: l.drop, near: l.near, show: l.show, poolX: l.poolX, cx: l.cx, cy: l.cy })),
        words: lamps.map((l) => l.words.map((w) => ({ d: w.d, v: w.v, last: !!w.last })))
      }),
      sample: (x, y) => light?.sample(x, y) ?? null,
      gl: !!light
    }
  }));
  return api;
}
