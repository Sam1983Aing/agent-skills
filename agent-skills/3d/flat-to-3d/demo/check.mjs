// From Flat to 3D: the mechanism, measured on the demo (run by scripts/check-demo.mjs).
// 1. It plays once on load without a click, and the three fronts leave and arrive together.
// 2. No fragment of the cabin is drawn outside the box all three fronts have passed. World positions are read back from
//    the real materials (their probe output) at several points of the projection, at half the window's size.
// 3. Inside that box the cabin is exactly the finished cabin: the same surface at the same pixel.
// 4. Sample points on the cabin's walls, roof and deck, projected to the screen: each one is drawn only once all three
//    fronts have passed it, and from then on, over 19 steps of the projection.
// 5. The ink stage comes first: the material never starts before the projection has finished.
// 6. The sweep: mid-way, every cabin pixel behind the plane is the finished material and every pixel ahead is the ink.
// 7. The drawings are renders of the model: its corners land on ink in each drawing, bare paper just outside them, and
//    a drawing's camera and the sheet it is printed on map any point to the same place.
// 8. The trees stand up only once the sweep has reached their plan symbol.
// 9. The story is a pure function of the scroll: monotonic going down, the same states coming back up.
// 10. The first try (a black cut while the fronts move) against the warm grey, and the controls.

const ready = '!!(window.__demo && window.__demo.ready)';
async function load(page, url) {
  await page.goto(url);
  await page.until(ready, 'demo built and playing', 60000);
}
const pct = (x) => (x * 100).toFixed(1) + '%';

export async function check({ page, url, label, wait }) {
  const r = [];
  const add = (name, ok, detail) => r.push({ name, ok, detail });
  const desktop = label === 'desktop';
  const base = url.split('?')[0];

  // 1. The first screen plays on its own.
  await load(page, base);
  const a = await page.js('__demo.state');
  await wait(2600);
  const b = await page.js('__demo.state');
  add('it plays once on load, without a click: the fronts leave within 2.6 s', a.playing && b.u > a.u && b.projection > 0,
    `u ${a.u.toFixed(3)} to ${b.u.toFixed(3)}, projection ${pct(b.projection)}`);
  const fr = await page.js('(__demo.seek(0.3), __demo.fronts())');
  const ratios = fr.travelled.map((t, i) => t / fr.reach[i]);
  const ap = await page.js('__demo.appearsAt');
  add('the cabin stands near the corner, so it can show early in the projection (Ferrow: f 0.2)', ap > 0.05 && ap < 0.25, `first fragment possible at f ${ap.toFixed(3)}`);
  add('the three fronts leave together and arrive together (each its own distance, one shared progress)',
    Math.max(...ratios) - Math.min(...ratios) < 1e-9, `plan ${fr.travelled[0].toFixed(2)} m up, elevation ${fr.travelled[1].toFixed(2)} m out, section ${fr.travelled[2].toFixed(2)} m across: ${ratios.map((x) => x.toFixed(4)).join(' / ')} of their reach`);

  // 2 and 3. Agreement, from world positions read back off the real shaders.
  const ag = await page.js(`__demo.agreement(${desktop ? '[0.35, 0.5, 0.65, 0.8, 0.95]' : '[0.6, 0.9]'})`);
  add('no fragment of the cabin is drawn outside the box all three fronts have passed (1 cm)',
    ag.frames.every((f) => f.outside === 0) && ag.frames.filter((f) => f.f >= 0.5).every((f) => f.drawn > 500),
    ag.frames.map((f) => `f ${f.f}: ${f.drawn} px drawn, ${f.outside} outside`).join('; ') + ` (${ag.size.join(' x ')} px)`);
  const full = ag.frames.filter((f) => f.inFull > 500);
  add('inside the box the cabin is exactly the finished cabin (same surface at the same pixel)',
    full.length > 0 && full.every((f) => f.matched / f.inFull > 0.995),
    full.map((f) => `f ${f.f}: ${f.matched} of ${f.inFull}`).join('; '));

  if (desktop) {
    // 4. Sample points.
    const pts = await page.js('__demo.points(300)');
    add('sample points: each is drawn only once all three fronts have passed it, and from then on',
      pts.points >= 200 && pts.early === 0 && pts.late <= pts.checked * 0.005,
      `${pts.points} points on walls, roof and deck, ${pts.frames} steps, ${pts.checked} checks: ${pts.early} drawn early, ${pts.late} missing late` + (pts.examples.length ? ' ' + JSON.stringify(pts.examples) : ''));

    // 5. Order.
    const ord = await page.js('__demo.order()');
    add('the ink stage comes first: no material before the projection has finished',
      ord.maxMaterialBeforeFull === 0 && ord.firstMaterial > ord.firstFull,
      `projection whole at u ${ord.firstFull.toFixed(3)}, material starts at u ${ord.firstMaterial.toFixed(3)}`);

    // 6. The sweep.
    const sw = await page.js('__demo.sweepProbe(0.5)');
    add('mid-sweep, behind the plane every cabin pixel is the finished material, ahead of it the ink stage',
      sw.behindMatch > 0.97 && sw.aheadMatch > 0.97 && sw.behind > 1000 && sw.ahead > 1000,
      `behind: ${pct(sw.behindMatch)} of ${sw.behind} px match the finished cabin; ahead: ${pct(sw.aheadMatch)} of ${sw.ahead} px match the ink`);
    add('the ink stage is paper white, the material dark (mean luminance of the cabin)', sw.inkLum > 0.7 && sw.matLum < 0.3,
      `ink ${sw.inkLum.toFixed(2)}, material ${sw.matLum.toFixed(2)}`);

    // 7. The drawings.
    const al = await page.js('__demo.align()');
    add('the drawings are renders of the model: its corners land on ink in all three, paper just outside',
      al.drawings.every((d) => d.onInk === d.points && d.controlsOnPaper >= d.points * 0.8),
      al.drawings.map((d) => `${d.drawing}: ${d.onInk} of ${d.points} on ink, ${d.controlsOnPaper} controls on paper (${d.texels.join(' x ')})`).join('; '));
    add('a drawing\'s camera and its sheet map a point to the same place', al.worstMapError < 1e-6, `worst ${al.worstMapError.toExponential(1)} m`);

    // 8. Trees.
    const tr = await page.js('__demo.trees()');
    add('each tree stands up only once the sweep has reached its plan symbol',
      tr.every((s) => s.trees.every((t) => t.up === t.reached)) && tr.some((s) => s.trees.some((t) => t.up)) && tr.some((s) => s.trees.some((t) => !t.up)),
      tr.map((s) => `m ${s.m}: ${s.trees.filter((t) => t.up).length} of ${s.trees.length} up`).join(', '));
  }

  // 9. Scroll: down in steps, then back up.
  await page.js('__demo.seek(0)');
  // wait for the scroll event to reach the story, then for the story to settle on it (it follows in about 0.4 s)
  const settle = async (want) => { for (let i = 0; i < 60; i++) { const s = await page.js('__demo.state'); if (Math.abs(s.target - want) < 0.004 && Math.abs(s.u - s.target) < 2e-4) return s; await wait(50); } return page.js('__demo.state'); };
  const go = (i) => page.js(`scrollTo(0, ${i / 10} * (document.documentElement.scrollHeight - innerHeight))`);
  const down = [], up = [];
  for (let i = 0; i <= 10; i++) { await go(i); down.push(await settle(i / 10)); }
  for (let i = 10; i >= 0; i--) { await go(i); up.unshift(await settle(i / 10)); }
  const mono = down.every((s, i) => !i || (s.u >= down[i - 1].u - 1e-6 && s.projection >= down[i - 1].projection - 1e-6 && s.material >= down[i - 1].material - 1e-6));
  const offScroll = Math.max(...down.map((s, i) => Math.abs(s.u - i / 10)));
  const offBack = Math.max(...down.map((s, i) => Math.max(Math.abs(s.projection - up[i].projection), Math.abs(s.material - up[i].material))));
  add('the story follows the scroll: monotonic going down, the same states coming back up', mono && offScroll < 0.005 && offBack < 2e-3,
    `projection ${down.map((s) => Math.round(s.projection * 100)).join(' ')} / material ${down.map((s) => Math.round(s.material * 100)).join(' ')} (%, every tenth of the scroll); story within ${offScroll.toFixed(4)} of the scroll, down and up within ${offBack.toFixed(4)}`);

  // 10. The first try, and the controls.
  if (desktop) {
    const cf = await page.js('__demo.cutFill(0.62)');
    add('the first try (a black cut while the fronts move) fills the cuts with dark bars, the warm grey does not',
      cf.black.dark > cf.grey.dark * 1.3 + 0.01, `dark cabin pixels at f 0.62: black ${pct(cf.black.dark)}, warm grey ${pct(cf.grey.dark)}`);
  }
  await page.js(`__demo.seek(0.32); document.getElementById('xray').click()`);
  await wait(120);
  const x = await page.js(`({ pressed: document.getElementById('xray').getAttribute('aria-pressed'),
    labels: ['lbPlan', 'lbElev', 'lbSec', 'lbBox'].filter((id) => +getComputedStyle(document.getElementById(id)).opacity > 0.5).length,
    ghost: __demo.scene.children.some((o) => o.visible && o.children.some((l) => l.material && l.material.userData && l.material.userData.ftGhost && l.material.userData.ftGhost.value === 1)) })`);
  add('X-ray labels the three fronts and the box, and shows the parts not yet agreed on as faint red lines', x.pressed === 'true' && x.labels === 4 && x.ghost,
    `${x.labels} labels, ghost lines ${x.ghost ? 'on' : 'off'}`);
  await page.js(`document.getElementById('xray').click(); document.getElementById('replay').click()`);
  const rp = await page.js('__demo.state');
  await wait(400);
  const rp2 = await page.js('__demo.state');
  await page.js(`document.getElementById('slow').click()`);
  const k = await page.js('__demo.state.k');
  await page.js(`document.getElementById('slow').click()`);
  add('Replay plays the story again from the start, Slow motion runs it four times slower', rp.playing && rp.u < 0.01 && rp2.u > rp.u && Math.abs(k - 0.25) < 1e-9,
    `after Replay u ${rp.u.toFixed(3)} then ${rp2.u.toFixed(3)}, slow rate ${k}`);
  await page.js(`(() => { const s = document.getElementById('story'); s.value = 700; s.dispatchEvent(new Event('input')); })()`);
  const sl = await page.js('__demo.state');
  add('the Story slider scrubs the story', !sl.playing && Math.abs(sl.u - 0.7) < 1e-6 && sl.material > 0, `u ${sl.u}, material ${pct(sl.material)}`);

  if (desktop) {
    const pf = await page.js('(__demo.seek(0.75), __demo.perf())');
    add('frame time (reported, not judged: other Chrome sessions may share the GPU)', true, `median ${pf.median} ms mid-sweep at 1440 x 900`);
  }
  return r;
}

export async function reduced({ page, wait }) {
  await page.until(ready, 'demo built', 60000);
  const a = await page.js('__demo.state');
  await wait(800);
  const b = await page.js('__demo.state');
  const ag = await page.js(`__demo.agreement([__demo.state.projection])`);
  const f = ag.frames[0];
  return [
    { name: 'no autoplay: a still, two thirds through the projection', ok: !a.playing && a.u === b.u && Math.abs(a.u - a.still) < 0.003, detail: `u ${a.u.toFixed(4)} held (still at ${a.still.toFixed(4)}), projection ${pct(a.projection)}` },
    { name: 'the still shows the mechanism: part of the cabin, nothing outside the box', ok: a.projection > 0.4 && a.projection < 0.95 && f.drawn > 500 && f.outside === 0, detail: `${f.drawn} px drawn, ${f.outside} outside` },
  ];
}
