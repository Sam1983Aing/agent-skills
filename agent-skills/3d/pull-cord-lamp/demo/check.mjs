// Pull-Cord Lamp: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// 1. The detent: a short tug leaves the bulb as it is, a pull past the detent clicks it to the next stop.
// 2. The dust does not move with the lamp. With the clock held and every mote drawn, the dust alone renders
//    the same pixels with the lamp swung 0.4 rad left or right. The first try (dust inside the cone) does not.
// 3. The beam picks which motes are lit: the lit dust's centre follows the lamp across the screen.
// 4. Contact-hardening: the letters' shadow edges are sharp next to the letters and soft far below them.
//    Plain PCF (the first try) is about as sharp in both places.
// 5. The controls do what they say. Reduced motion starts lit with the dust clock held.

const READY = '!!window.__demo && document.body.classList.contains("is-lit")';

// Everything below runs inside the page, in one task, so the readback sees the frame just drawn.
const SETUP = `(() => {
  const L = __demo.lamp, gl = __demo.gl;
  const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, k = W / innerWidth;
  const read = () => { const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
  const lum = (px, i) => 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
  window.__m = { L, gl, W, H, k, read, lum };
})()`;

export async function check({ page, url, label, wait }) {
  const r = [];
  const add = (name, ok, detail) => r.push({ name, ok, detail });
  const base = url.split('?')[0];

  // 1. The detent. Wait for the entrance (the cord pulls itself to tungsten) and for the swing to settle.
  await page.goto(base);
  await page.until(READY, 'the lamp lit by its entrance', 30000);
  await wait(3500);
  const mouse = (type, x, y, buttons) => page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
  async function tug(px) {
    const a = await page.js('__demo.lamp.acornScreen()');
    await mouse('mousePressed', a.x, a.y, 1);
    for (let i = 1; i <= 12; i++) { await mouse('mouseMoved', a.x, a.y + (px * i) / 12, 1); await wait(17); }
    await wait(80);
    await mouse('mouseReleased', a.x, a.y + px, 0);
    await wait(1400);
  }
  const m0 = await page.js('__demo.lamp.mode');
  await tug(10);
  const m1 = await page.js('__demo.lamp.mode');
  await wait(1500);
  await tug(110);
  const m2 = await page.js('__demo.lamp.mode');
  add('a short tug leaves the bulb, a pull past the detent clicks to the next stop', m0 === m1 && m2 !== m1,
    `${m0} → 10 px tug → ${m1} → 110 px pull → ${m2}`);

  // Hold everything still for the pixel checks
  await page.js(SETUP);
  await page.js(`__m.L.debug.freeze(true); __m.L.debug.holdClock(7); __m.L.debug.setModeInstant('tungsten')`);

  // 2. Independence: every mote drawn, the dust alone, lamp at -0.4 and +0.4 rad.
  const same = await page.js(`(() => {
    const { L, read } = __m;
    const diff = (firstTry) => {
      L.haze.visible = true;
      L.dust.visible = !firstTry;
      L.firstTryDust.visible = firstTry;
      for (const d of [L.dust, L.firstTryDust]) { d.material.uniforms.uShowAll.value = 1; d.material.uniforms.uOpacity.value = 1; }
      // Hold the beam's uniforms at the rest pose, so the lighting is the same in both frames and only
      // where the motes are can differ. The lamp's transform still moves (that is what carries the first try)
      L.debug.pose(0);
      const apex = L.dust.material.uniforms.uApex.value.clone(), axis = L.dust.material.uniforms.uAxis.value.clone();
      const hold = () => { L.dust.material.uniforms.uApex.value.copy(apex); L.dust.material.uniforms.uAxis.value.copy(axis); };
      L.debug.pose(-0.4); hold(); L.debug.renderDustOnly(); const a = read();
      L.debug.pose(0.4); hold(); L.debug.renderDustOnly(); const b = read();
      let lit = 0, moved = 0;
      for (let i = 0; i < a.length; i += 4) {
        const la = a[i] + a[i + 1] + a[i + 2], lb = b[i] + b[i + 1] + b[i + 2];
        if (la > 20 || lb > 20) { lit++; if (Math.abs(la - lb) > 20) moved++; }
      }
      return { lit, moved, share: moved / Math.max(1, lit) };
    };
    const room = diff(false), lamp = diff(true);
    for (const d of [L.dust, L.firstTryDust]) d.material.uniforms.uShowAll.value = 0;
    return { room, lamp };
  })()`);
  add('the dust stays put when the lamp swings (every mote drawn, clock and lighting held)', same.room.lit > 2000 && same.room.share < 0.005,
    `${(same.room.share * 100).toFixed(2)}% of ${same.room.lit} dust pixels change between -0.4 and +0.4 rad`);
  add('the first try carries its dust with the lamp', same.lamp.share > 0.5,
    `${(same.lamp.share * 100).toFixed(0)}% of ${same.lamp.lit} dust pixels change`);

  // 3. The beam picks the lit motes: their centre follows the lamp.
  const follow = await page.js(`(() => {
    const { L, read, W, k } = __m;
    L.dust.visible = true; L.firstTryDust.visible = false; L.dust.material.uniforms.uOpacity.value = 1;
    const centre = (angle) => {
      L.debug.pose(angle); L.debug.renderDustOnly(); const px = read();
      let n = 0, sx = 0;
      for (let i = 0; i < px.length; i += 4) { const v = px[i] + px[i + 1] + px[i + 2]; if (v > 30) { n++; sx += ((i / 4) % W) * v; } }
      let sv = 0; for (let i = 0; i < px.length; i += 4) { const v = px[i] + px[i + 1] + px[i + 2]; if (v > 30) sv += v; }
      return { x: sx / Math.max(1, sv) / k, n };
    };
    return { left: centre(-0.35), right: centre(0.35) };
  })()`);
  add('the lit motes follow the beam', follow.right.x - follow.left.x > 25 && follow.left.n > 200 && follow.right.n > 200,
    `centre of the lit dust at x ${follow.left.x.toFixed(0)} px (lamp left) and ${follow.right.x.toFixed(0)} px (lamp right), ${follow.left.n} and ${follow.right.n} pixels`);

  // 4. Contact-hardening, measured on a test rod: 6 cm thick, standing 0.6 units straight out of the wall at
  // the brightest point of the pool, with the type hidden. Its shadow runs down the wall from where the rod
  // meets it. Edge width (80% to 20% of the shadow's depth) across that shadow, near the wall end and near the
  // far end. Contact-hardening opens with the distance from the rod, plain PCF stays the same.
  const shadow = await page.js(`(() => {
    const { L, read, lum, W, H, k } = __m, T = L.debug.THREE;
    L.debug.pose(0); L.haze.visible = false; L.dust.visible = false; L.firstTryDust.visible = false; L.type.visible = false;
    const rod = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 0.6), new T.MeshStandardMaterial({ color: 0x777777 }));
    rod.position.set(-0.3, -0.5, 0.3); rod.castShadow = true; rod.updateMatrixWorld();
    L.scene.add(rod);
    const light = new T.Vector3(); L.spotLight.getWorldPosition(light);
    const tip = new T.Vector3(-0.3, -0.5, 0.6), base = new T.Vector3(-0.3, -0.5, 0);
    const end = tip.clone().add(tip.clone().sub(light).multiplyScalar(tip.z / (light.z - tip.z))); end.z = 0;
    const scr = (v) => { const p = v.clone().project(L.camera); return { x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H }; };
    const s0 = scr(base), s1 = scr(end);
    const measure = (radius) => {
      L.spotLight.shadow.radius = radius;
      rod.castShadow = true; L.debug.render(); const a = read();
      rod.castShadow = false; L.debug.render(); const b = read();
      const S = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return 0; const i = ((H - 1 - y) * W + x) * 4; return lum(b, i) - lum(a, i); };
      const edge = (f) => {
        const cx = s0.x + (s1.x - s0.x) * f, cy = s0.y + (s1.y - s0.y) * f;
        const half = Math.round(70 * k), v = [];
        for (let dx = -half; dx <= half; dx++) v.push(S(cx + dx, cy));
        let pk = 0; for (let i = 1; i < v.length; i++) if (v[i] > v[pk]) pk = i;
        const mx = v[pk]; if (mx < 4) return { width: NaN, depth: mx };
        const side = (dir) => { let i80 = pk, i20 = pk; while (i80 + dir >= 0 && i80 + dir < v.length && v[i80 + dir] >= 0.8 * mx) i80 += dir;
          i20 = i80; while (i20 + dir >= 0 && i20 + dir < v.length && v[i20 + dir] > 0.2 * mx) i20 += dir; return Math.abs(i20 - i80); };
        return { width: (side(-1) + side(1)) / 2 / k, depth: mx };
      };
      return { near: edge(0.22), far: edge(0.85) };
    };
    const contact = measure(100), plain = measure(1);
    L.scene.remove(rod); L.type.visible = true;
    L.spotLight.shadow.radius = L.firstTry ? 1 : 100;
    return { contact, plain, length: Math.hypot(s1.x - s0.x, s1.y - s0.y) / k };
  })()`);
  const c = shadow.contact, p = shadow.plain, w = (e) => e.width.toFixed(1);
  add('shadows are sharp where they leave the wall and soft at their far end', c.far.width > 2 * c.near.width && c.far.width > 2.5 * p.far.width && p.far.width < 2 * Math.max(1, p.near.width),
    `a rod's shadow ${shadow.length.toFixed(0)} px long. Contact-hardening: edge ${w(c.near)} px near the wall, ${w(c.far)} px at the far end. Plain PCF: ${w(p.near)} px and ${w(p.far)} px`);

  await page.js(`__m.L.debug.freeze(false); __m.L.debug.holdClock(null)`);

  // 5. The controls
  await page.js(`document.querySelector('#slow').click()`);
  const slow = await page.js('__demo.lamp.timeScale');
  await page.js(`document.querySelector('#slow').click()`);
  await page.js(`document.querySelector('#xray').click()`);
  const xr = await page.js(`({ on: __demo.lamp.xray, all: __demo.lamp.dust.material.uniforms.uShowAll.value })`);
  await page.js(`document.querySelector('#xray').click()`);
  await page.js(`document.querySelector('input[value="lamp"]').click()`);
  await wait(100);
  const ft = await page.js(`({ on: __demo.lamp.firstTry, radius: __demo.lamp.spotLight.shadow.radius, inCone: __demo.lamp.firstTryDust.visible, inRoom: __demo.lamp.dust.visible })`);
  await page.js(`document.querySelector('input[value="room"]').click()`);
  await page.js(`document.querySelector('#replay').click()`);
  await wait(300);
  const out = await page.js('__demo.lamp.mode');
  await page.until('__demo.lamp.mode !== "off"', 'the replayed entrance', 6000).catch(() => {});
  const back = await page.js('__demo.lamp.mode');
  add('Slow motion runs the lamp at a quarter speed', slow === 0.25, `time scale ${slow}`);
  add('X-ray draws every mote', xr.on === true && xr.all === 1, JSON.stringify(xr));
  add('the first-try switch puts the dust in the cone and the shadows on plain PCF', ft.on && ft.radius === 1 && ft.inCone && !ft.inRoom, JSON.stringify(ft));
  add('Replay puts the lamp out and pulls the cord again', out === 'off' && back !== 'off', `${out} after 0.3 s, then ${back}`);
  return r;
}

export async function reduced({ page, wait }) {
  const r = [];
  await page.until('!!window.__demo', 'the demo', 20000);
  await wait(800);
  const s = await page.js(`({ mode: __demo.lamp.mode, t: __demo.lamp.dust.material.uniforms.uTime.value })`);
  await wait(1000);
  const t2 = await page.js('__demo.lamp.dust.material.uniforms.uTime.value');
  r.push({ name: 'starts lit, with the dust clock held', ok: s.mode !== 'off' && s.t === 5.2 && t2 === 5.2, detail: `bulb ${s.mode}, dust clock ${s.t} then ${t2}` });
  return r;
}
