// Buoyant Type: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// Everything that matters is stepped by hand at a fixed 1/60 s (debug.pause, debug.advance), so the numbers
// don't depend on how fast headless Chrome draws.
// 1. Archimedes: at rest every letter floats with half of itself under water.
// 2. The swell reaches every letter: each one lifts and heels, and the tank's energy climbs.
// 3. The heel comes from the water: each letter's tilt follows the slope of the wave under it.
// 4. The wave train is the bigger swell: the first try (one crest) heels the word much less.
// 5. Two swells back to back: every letter stays on screen, above the dock's words and clear of the panel.
// 6. The swell reaches the GPU: the frame changes.
// 7. The controls and the keyboard do what they say. Reduced motion floats the word at once and idles.

const READY = '!!window.__demo && __demo.flume.arrived';

const SETUP = `(() => {
  const F = __demo.flume, gl = __demo.gl;
  const letters = F.bodies.map((b, i) => i).filter((i) => !F.bodies[i].disabled && !F.bodies[i].isSpar);
  const settle = (s = 5) => { F.sim.calmFlumeSmoothly(); F.debug.advance(s, 60, false); };
  // Step the tank for a while after a swell, sampling every body every frame
  const watch = (seconds, each) => { const n = Math.round(seconds * 60); for (let k = 0; k < n; k++) { F.debug.advance(1 / 60, 60, false); each(k); } };
  const read = () => { const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
  window.__m = { F, gl, letters, settle, watch, read };
})()`;

// A swell from the left, watched for 4 s: how far each letter lifts and heels, and how well its heel follows the water
const SWELL = (profile) => `(() => {
  const { F, letters, settle, watch } = __m;
  F.firstTry = ${profile === 'crest'};
  settle();
  const y0 = letters.map((i) => F.bodies[i].y);
  const lift = letters.map(() => 0), heel = letters.map(() => 0);
  let peak = 0;
  const wave = letters.map(() => []), tilt = letters.map(() => []);
  F.swell(1);
  watch(4, () => {
    peak = Math.max(peak, F.energy);
    letters.forEach((i, k) => {
      const b = F.bodies[i];
      lift[k] = Math.max(lift[k], Math.abs(b.y - y0[k]));
      heel[k] = Math.max(heel[k], Math.abs(b.rotZ));
      // the wave's own angle under the letter, the thing the strips feel
      wave[k].push(Math.atan(F.sim.sampleSlopeAtWorldX(b.x)));
      tilt[k].push(b.rotZ);
    });
  });
  // A letter is a damped body, so its tilt answers the wave a beat later: correlate at each lag up to 1 s
  const corrAt = (lag) => {
    let sxy = 0, sxx = 0, syy = 0, sx = 0, sy = 0, n = 0;
    wave.forEach((w, k) => { for (let t = 0; t + lag < w.length; t++) { const a = w[t], r = tilt[k][t + lag]; sx += a; sy += r; sxx += a * a; syy += r * r; sxy += a * r; n++; } });
    return (n * sxy - sx * sy) / Math.sqrt(Math.max(1e-9, (n * sxx - sx * sx) * (n * syy - sy * sy)));
  };
  let corr = -1, lag = 0;
  for (let l = 0; l <= 60; l++) { const c = corrAt(l); if (c > corr) { corr = c; lag = l; } }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  F.firstTry = false;
  return { lift, heel, peak, corr, lagMs: Math.round(lag * 1000 / 60), corr0: corrAt(0), meanHeel: mean(heel), meanLift: mean(lift) };
})()`;

export async function check({ page, url, label, wait }) {
  const r = [];
  const add = (name, ok, detail) => r.push({ name, ok, detail });
  await page.goto(url.split('?')[0]);
  await page.until(READY, 'the word to surface', 30000);
  await wait(1500);
  await page.js(SETUP);
  await page.js('__m.F.debug.pause(true)');

  // 1. Archimedes. Half density, so half of each letter under water, averaged over 2 s of the idle tank
  const rest = await page.js(`(() => {
    const { F, letters, settle } = __m;
    settle(3);
    const sum = letters.map(() => 0);
    for (let k = 0; k < 120; k++) { F.debug.advance(1 / 60, 60, false); letters.forEach((i, j) => { sum[j] += F.debug.strips(i).reduce((a, s) => a + s.subFrac, 0) / 7; }); }
    return sum.map((v) => v / 120);
  })()`);
  add('every letter floats with half of itself under water', rest.every((v) => v > 0.45 && v < 0.55),
    'under water: ' + rest.map((v) => (v * 100).toFixed(0) + '%').join(', '));

  // 2 and 3. The wave train
  const train = await page.js(SWELL('train'));
  const deg = (v) => (v * 57.3).toFixed(0) + '°';
  add('a swell lifts and heels every letter', train.lift.every((v) => v > 0.2) && train.heel.every((v) => v > 0.12) && train.peak > 0.6,
    `lift ${train.lift.map((v) => v.toFixed(2)).join(' ')} units, heel ${train.heel.map(deg).join(' ')}, peak energy ${train.peak.toFixed(2)}`);
  add('each letter\'s heel follows the slope of the water under it', train.corr > 0.85 && train.lagMs < 600,
    `correlation ${train.corr.toFixed(2)} between tilt and the wave's angle ${train.lagMs} ms earlier (${train.corr0.toFixed(2)} with no lag), every letter every frame for 4 s`);

  // 4. The first try
  const crest = await page.js(SWELL('crest'));
  add('the wave train moves the word far more than the first try', train.peak > 1.4 * crest.peak && train.meanLift > 1.25 * crest.meanLift && train.meanHeel > 1.2 * crest.meanHeel,
    `peak energy ${train.peak.toFixed(2)} against ${crest.peak.toFixed(2)}, mean lift ${train.meanLift.toFixed(2)} against ${crest.meanLift.toFixed(2)} units, mean steepest heel ${deg(train.meanHeel)} against ${deg(crest.meanHeel)}`);

  // 5. Two swells 0.7 s apart: every body on screen and above the dock's words, sampled every 3 frames for 6 s
  const frame = await page.js(`(() => {
    const { F, settle, watch } = __m;
    settle();
    const W = innerWidth, H = innerHeight;
    const dockTop = document.querySelector('#dock').offsetTop;
    const bodies = F.bodies.map((b, i) => i).filter((i) => !F.bodies[i].disabled);
    const P = document.querySelector('.panel').getBoundingClientRect();
    let worst = { out: -1e9, dock: -1e9, panel: -1e9 };
    const look = () => bodies.forEach((i) => {
      const r = F.screenRect(i);
      worst.out = Math.max(worst.out, -r.left, r.right - W, -r.top, r.bottom - H);
      if (!F.bodies[i].isSpar) worst.dock = Math.max(worst.dock, r.bottom - dockTop);
      // overlap with the panel: positive means it covers part of a letter
      worst.panel = Math.max(worst.panel, Math.min(r.right - P.left, P.right - r.left, r.bottom - P.top, P.bottom - r.top));
    });
    F.swell(1);
    watch(0.7, (k) => { if (k % 3 === 0) look(); });
    F.swell(-1);
    watch(5.3, (k) => { if (k % 3 === 0) look(); });
    return worst;
  })()`);
  add('two swells back to back: nothing leaves the screen', frame.out <= 0, `furthest edge ${frame.out.toFixed(1)} px past the screen (negative is inside)`);
  add('two swells back to back: no letter reaches the dock\'s words', frame.dock < 0, `lowest letter edge ${(-frame.dock).toFixed(0)} px above the sentence`);
  add('two swells back to back: the panel never covers a letter', frame.panel < 0, `closest approach ${(-frame.panel).toFixed(0)} px`);

  // 6. GPU: the frame before the swell and 1 s into it
  const gpu = await page.js(`(() => {
    const { F, settle, read } = __m;
    settle(); F.debug.draw(); const a = read();
    F.swell(1); F.debug.advance(1, 60, true); const b = read();
    let changed = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) changed++;
    return changed / (a.length / 4);
  })()`);
  add('the swell reaches the GPU', gpu > 0.05, `${(gpu * 100).toFixed(1)}% of pixels change`);

  // 7. Controls
  await page.js(`(() => { __m.settle(); __m.F.debug.pause(false); })()`);
  await page.js(`document.querySelector('#slow').click()`);
  const slow = await page.js('__demo.flume.timeScale');
  await page.js(`document.querySelector('#slow').click()`);
  await page.js(`document.querySelector('#xray').click()`);
  await wait(300);
  const xr = await page.js(`(() => { const c = document.querySelectorAll('.flume-stage canvas')[1], x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let ink = 0; for (let i = 3; i < x.length; i += 4) if (x[i] > 0) ink++; return { on: __demo.flume.xray, shown: getComputedStyle(c).display !== 'none', ink }; })()`);
  await page.js(`document.querySelector('#xray').click()`);
  await page.js(`document.querySelector('input[value="crest"]').click()`);
  const ft = await page.js(`({ on: __demo.flume.firstTry, profile: __demo.flume.sim.swellProfile, tilt: __demo.flume.sim.maxTilt })`);
  await page.js(`document.querySelector('input[value="train"]').click()`);
  const ftOff = await page.js(`({ profile: __demo.flume.sim.swellProfile, tilt: __demo.flume.sim.maxTilt })`);
  await page.js(`document.querySelector('#replay').click()`);
  await wait(250);
  const down = await page.js(`Math.max(...__demo.flume.bodies.filter((b) => !b.disabled).map((b) => b.y - __demo.flume.sim.baseWaterY))`);
  await page.until(READY, 'the replayed entrance', 12000).catch(() => {});
  await wait(1500);
  const up = await page.js(`Math.max(...__demo.flume.bodies.filter((b) => !b.disabled).map((b) => Math.abs(b.y - __demo.flume.sim.baseWaterY)))`);
  add('Slow motion runs the tank at a quarter speed', slow === 0.25, `time scale ${slow}`);
  add('X-ray draws the strips and the waterline', xr.on && xr.shown && xr.ink > 2000, JSON.stringify(xr));
  add('the first-try switch brings back one crest and the 23° cap', ft.on && ft.profile === 'crest' && Math.abs(ft.tilt - 0.4) < 1e-6 && ftOff.profile === 'train' && ftOff.tilt > 0.45,
    `${JSON.stringify(ft)} then ${JSON.stringify(ftOff)}`);
  add('Replay sinks the word and it surfaces again', down < -0.8 && up < 0.3, `highest body ${down.toFixed(2)} below the line after 0.25 s, all within ${up.toFixed(2)} of it after the entrance`);

  // The keyboard path: focus the tank, ArrowRight sends a swell
  const e0 = await page.js(`(() => { __m.F.sim.calmFlumeSmoothly(); __demo.flume.canvas.focus(); return __demo.flume.energy; })()`);
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await wait(400);
  const e1 = await page.js('__demo.flume.energy');
  add('ArrowRight on the focused tank sends a swell', e1 > e0 + 0.3, `energy ${e0.toFixed(2)} to ${e1.toFixed(2)}`);
  return r;
}

export async function reduced({ page, wait }) {
  const r = [];
  await page.until('!!window.__demo', 'the demo', 20000);
  await wait(600);
  const s = await page.js(`(() => { const f = __demo.flume; return { arrived: f.arrived, ambient: f.sim.ambientScale,
    off: Math.max(...f.bodies.filter((b) => !b.disabled).map((b) => Math.abs(b.y - f.sim.baseWaterY))), frames: f.debug.frames }; })()`);
  await wait(1200);
  const f2 = await page.js('__demo.flume.debug.frames');
  r.push({ name: 'the word already floats and the tank holds still', ok: s.arrived && s.ambient === 0 && s.off < 0.15,
    detail: `arrived ${s.arrived}, wave-maker ${s.ambient}, every body within ${s.off.toFixed(2)} of the line` });
  r.push({ name: 'a still tank draws no frames', ok: f2 - s.frames <= 2, detail: `${f2 - s.frames} frames in 1.2 s` });
  return r;
}
