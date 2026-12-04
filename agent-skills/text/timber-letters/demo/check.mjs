// Timber Letters: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// 1. It plays on load without a click: the flat HTML page first, then the letters standing and the camera tilted.
// 2. The trace finds every piece: "One way of building." is 19 outsides and 7 holes, the three names 24 and 11
//    (Ferrow's own counts), and every O, e, a, o, b, d, g, 0 has one hole, every 8 two, nothing else any.
// 3. The traced outline lands on the HTML text: the browser's own text is photographed alone (in magenta, the letters
//    hidden) and its ink bounds are compared with the traced outlines projected through the same camera, flat and
//    tilted. This is pixels against geometry, not the code checking itself.
// 4. The letters are as deep as the finish says, standing on the paper.
// 5. Each letter stands in its contact shadow, and the grain follows the block.
// 6. The canvas scale is the detail, and the controls do what they say.
import { inflateSync } from 'node:zlib';

// A small PNG decoder (8-bit RGB or RGBA, not interlaced: what Chrome's screenshots are).
function png(buf) {
  let p = 8, w = 0, h = 0, type = 0; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), tag = buf.toString('ascii', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (tag === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); type = data[9]; }
    else if (tag === 'IDAT') idat.push(data); else if (tag === 'IEND') break;
    p += 12 + len;
  }
  const bpp = { 2: 3, 6: 4 }[type], stride = w * bpp, raw = inflateSync(Buffer.concat(idat)), out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1), row = out.subarray(y * stride, (y + 1) * stride), prev = y ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? row[x - bpp] : 0, b = prev ? prev[x] : 0, c = prev && x >= bpp ? prev[x - bpp] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      row[x] = v & 255;
    }
  }
  return { w, h, bpp, px: out };
}
// Bounds of the magenta pixels (at least half covered: green under 120 over cream paper) inside a region, in CSS px.
function magenta(img, dpr, [x0, y0, x1, y1]) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity, n = 0;
  for (let y = Math.max(0, Math.floor(y0 * dpr)); y < Math.min(img.h, Math.ceil(y1 * dpr)); y++)
    for (let x = Math.max(0, Math.floor(x0 * dpr)); x < Math.min(img.w, Math.ceil(x1 * dpr)); x++) {
      const o = (y * img.w + x) * img.bpp, r = img.px[o], g = img.px[o + 1], bl = img.px[o + 2];
      if (r > 170 && bl > 170 && g < 120) { n++; a = Math.min(a, x); c = Math.max(c, x + 1); b = Math.min(b, y); d = Math.max(d, y + 1); }
    }
  return { x0: a / dpr, y0: b / dpr, x1: c / dpr, y1: d / dpr, n };
}

const ready = '!!(window.__demo && window.__demo.ready)';
async function load(page, url) { await page.goto(url); await page.until(ready, 'demo built', 60000); }
async function at(page, wait, s) { const now = await page.js('__demo.t()'); if (s > now) await wait((s - now) * 1000); }
const EXPECT = { O: 1, e: 1, a: 1, o: 1, b: 1, d: 1, g: 1, 0: 1, 8: 2 };   // Barlow's counters

export async function check({ page, url, label, wait }) {
  const r = [], add = (name, ok, detail) => r.push({ name, ok, detail });
  const base = url.split('?')[0], phone = label === 'phone', dpr = phone ? 2 : 1;

  // 1. On load: flat first, then standing and tilted.
  await load(page, base);
  const a = await page.js('({ t: __demo.t(), ...__demo.look, tiltDeg: __demo.look.pose.tilt })');
  add('it opens as the flat HTML page: camera square on, letters not up yet', a.t < 0.6 && a.tiltDeg < 1 && a.rise < 0.05, `at ${a.t.toFixed(2)} s: tilt ${a.tiltDeg.toFixed(2)}°, rise ${a.rise.toFixed(2)}`);
  await at(page, wait, 5.3);
  const b = await page.js('({ t: __demo.t(), ...__demo.look, tiltDeg: __demo.look.pose.tilt })');
  const sunTurn = Math.acos(Math.max(-1, Math.min(1, a.sunDir.x * b.sunDir.x + a.sunDir.y * b.sunDir.y + a.sunDir.z * b.sunDir.z))) * 180 / Math.PI;
  add('then, without a click, the letters stand, the camera tilts and the sun turns low', b.rise === 1 && b.tilt === 1 && b.tiltDeg > 35 && sunTurn > 60 && Math.asin(b.sunDir.z) * 180 / Math.PI < 25,
    `at ${b.t.toFixed(1)} s: rise ${b.rise}, tilt ${b.tiltDeg.toFixed(1)}°, the sun turned ${sunTurn.toFixed(0)}° to ${(Math.asin(b.sunDir.z) * 180 / Math.PI).toFixed(0)}° high`);

  // 2. The trace: counts and holes per character.
  const s = await page.js('__demo.stats()');
  add('"One way of building." traces to 19 outsides and 7 holes, the three names to 24 and 11 (Ferrow\'s counts)',
    s.title.outers === 19 && s.title.holes === 7 && s.names.outers === 24 && s.names.holes === 11,
    `title ${s.title.outers} + ${s.title.holes} from a ${s.title.canvas.join(' × ')} canvas at ${s.title.pxPerEm} px/em in ${s.title.traceMs} ms, names ${s.names.outers} + ${s.names.holes}`);
  const hc = await page.js('[...__demo.holes("title"), ...__demo.holes("names")]');
  const wrong = hc.filter((c) => c.holes !== (EXPECT[c.ch] || 0) || c.pieces < 1);
  add('every O, e, a, o, b, d, g and 0 has one hole, every 8 two, nothing else has any', wrong.length === 0,
    wrong.length ? 'wrong: ' + wrong.map((c) => `${c.ch} ${c.holes} holes in ${c.pieces} pieces`).join(', ') : hc.map((c) => c.ch + (c.holes ? `(${c.holes})` : '')).join(''));

  // 3. Traced outline against the HTML text, in pixels, flat and tilted.
  for (const pose of ['flat', 'rest']) {
    await page.js(`__demo.pose('${pose}')`); await page.js('__demo.proof(true)'); await wait(350);
    const shot = png(Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    const res = [];
    for (const which of ['title', 'names']) {
      const t = await page.js(`__demo.footBox('${which}')`), pad = 24;
      const m = magenta(shot, dpr, [t.x0 - pad, t.y0 - pad, t.x1 + pad, t.y1 + pad]);
      const err = Math.max(Math.abs(m.x0 - t.x0), Math.abs(m.y0 - t.y0), Math.abs(m.x1 - t.x1), Math.abs(m.y1 - t.y1));
      res.push({ which, err, m, t, w: t.x1 - t.x0 });
    }
    await page.js('__demo.proof(false)');
    const limit = 3;
    add(`${pose === 'flat' ? 'square on' : 'tilted to rest'}: the traced outlines land on the browser's own HTML text (within ${limit} px)`,
      res.every((q) => q.m.n > 200 && q.err <= limit),
      res.map((q) => `${q.which} ${q.w.toFixed(0)} px wide, edges off by ${q.err.toFixed(2)} px (ink ${q.m.x0.toFixed(1)}..${q.m.x1.toFixed(1)}, trace ${q.t.x0.toFixed(1)}..${q.t.x1.toFixed(1)})`).join('; '));
  }

  // 4. Depth.
  await page.js(`__demo.pose('rest')`);
  const ex = await page.js('[...__demo.extrusion("title"), ...__demo.extrusion("names")]');
  const depthOk = ex.every((e) => Math.abs(e.height - (e.finish.depth + 2 * e.finish.bevel) * e.fontPx) < 0.01 * e.height + 0.01 && e.foot >= 0 && e.foot < 0.005 * e.fontPx);
  add('the letters are as deep as the finish says, foot on the paper (timber 0.119 em, card 0.032 em, plus the bevel each side)', depthOk,
    ex.slice(0, 2).map((e) => `${e.finish.look} at ${e.fontPx} px: ${e.height.toFixed(2)} px high (expected ${((e.finish.depth + 2 * e.finish.bevel) * e.fontPx).toFixed(2)}), foot ${e.foot.toFixed(3)} px`).join('; '));

  // 5. Contact shadow and grain.
  const ring = await page.js('({ t: __demo.shadowRing("title"), n: __demo.shadowRing("names") })');
  add('every letter stands in its own contact shadow (shadow alpha along each traced outline, none far away)', ring.t.min > 0.05 && ring.n.min > 0.05 && ring.t.far < 0.01,
    `title: ${ring.t.count} pieces, lowest ${ring.t.min.toFixed(2)}, mean ${ring.t.mean.toFixed(2)}; names lowest ${ring.n.min.toFixed(2)}; 0.9 em away ${ring.t.far.toFixed(3)}`);
  const gr = await page.js('__demo.grain()');
  add('the grain follows the block: along the line on the faces, parallel to the paper round every wall', gr.faces === 1 && gr.walls === 1 && Math.abs(gr.tileEm - 0.66) < 0.01,
    `faces ${(gr.faces * 100).toFixed(1)}% of ${gr.vertices[0]} vertices, walls and bevels ${(gr.walls * 100).toFixed(1)}% of ${gr.vertices[1]}, one larch tile per ${gr.tileEm} em`);

  if (!phone) {
    // 6. Detail and controls.
    const coarse = await page.js(`(document.querySelector('input[name="trace"][value="coarse"]').click(), __demo.stats())`);
    await page.js(`document.querySelector('input[name="trace"][value="fine"]').click()`);
    add('the canvas scale is the detail: at 60 px per em the triangles drop by more than half, the holes stay', coarse.title.triangles < s.title.triangles / 2 && coarse.title.holes === 7,
      `title ${s.title.triangles} triangles at 300 px/em, ${coarse.title.triangles} at 60 (canvas ${coarse.title.canvas.join(' × ')}), ${coarse.title.holes} holes`);
    await page.js(`document.getElementById('xray').click()`);
    const xr = await page.js(`({ pressed: document.getElementById('xray').getAttribute('aria-pressed'), lines: __demo.lines(), fig: getComputedStyle(document.querySelector('.xr-fig')).display, cap: document.getElementById('xr-cap').textContent })`);
    await page.js(`document.getElementById('xray').click()`);
    add('X-ray draws every traced loop and shows the canvas the title was traced from', xr.pressed === 'true' && xr.lines === s.title.loops + s.names.loops && xr.fig === 'block', `${xr.lines} loops drawn; "${xr.cap.slice(0, 70)}..."`);
    await page.js(`document.getElementById('html').click()`); await wait(400);
    const ht = await page.js(`({ color: getComputedStyle(document.getElementById('title')).color, shown: __demo.shown(), lines: __demo.lines() })`);
    await page.js(`document.getElementById('html').click()`);
    add('HTML text shows the browser\'s own text in red under the traced outlines, letters away', ht.color === 'rgb(200, 55, 45)' && !ht.shown && ht.lines === s.title.loops + s.names.loops, `title colour ${ht.color}, letters ${ht.shown ? 'still shown' : 'away'}, ${ht.lines} outlines`);
    const card = await page.js(`(document.querySelector('input[name="finish"][value="card"]').click(), { m: __demo.materials(), s: __demo.stats() })`);
    const first = await page.js(`(document.querySelector('input[name="finish"][value="first"]').click(), { m: __demo.materials(), s: __demo.stats() })`);
    await page.js(`document.querySelector('input[name="finish"][value="timber"]').click()`);
    add('Finish: card is black card 0.036 em, the first pick a relief title (ink by slope) with timber names',
      card.m[0][0] === '#1b1a18' && card.s.title.depthEm === 0.036 && first.m[0][0] === 'vertex' && first.m[1][0] === 'map' && first.s.names.depthEm === 0.1,
      `card ${card.m[0].join('/')} at ${card.s.title.depthEm} em; first pick title ${first.m[0][0]}, names ${first.m[1][0]} at ${first.s.names.depthEm} em`);
    await page.js(`__demo.pose('live')`);
    await page.js(`document.getElementById('replay').click()`);
    const rp = await page.js('({ t: __demo.t(), tilt: __demo.look.pose.tilt })');
    add('Replay starts again from the flat page', rp.t < 0.5 && rp.tilt < 1, `t ${rp.t.toFixed(2)} s, tilt ${rp.tilt.toFixed(2)}°`);
  }
  return r;
}

export async function reduced({ page, wait }) {
  await page.until(ready, 'demo built', 60000);
  const a = await page.js('({ ...__demo.look, tiltDeg: __demo.look.pose.tilt, yaw: __demo.look.pose.yaw })');
  await wait(800);
  const b = await page.js('({ tiltDeg: __demo.look.pose.tilt, yaw: __demo.look.pose.yaw })');
  return [
    { name: 'the letters stand at once, no rise', ok: a.rise === 1 && a.fade === 1, detail: `rise ${a.rise}, fade ${a.fade}` },
    { name: 'the camera is at rest at once and stays there (no drift)', ok: a.tiltDeg > 35 && a.tiltDeg === b.tiltDeg && a.yaw === b.yaw, detail: `tilt ${a.tiltDeg.toFixed(1)}° then ${b.tiltDeg.toFixed(1)}°` },
  ];
}
