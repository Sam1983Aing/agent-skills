// Timber Letters demo: Ferrow's forest sheet as real HTML, tilted in 3D with CSS3DRenderer, and its title and cabin
// names traced from that HTML and extruded with three.js in the same space, so they stand exactly on the text.
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { runsFromDom, trace, buildLetters, outlines, holesPerCharacter, bevelThatFits, FINISHES } from '../../assets/letters.js';

const Q = new URLSearchParams(location.search);
const $ = (s) => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RATE = Math.max(0.01, parseFloat(Q.get('rate') || '1'));   // a recorder can slow the clock: ?rate=0.2
window.__demo = { ready: null };

const stage = $('#stage'), sheet = $('#sheet'), title = $('#title'), names = [...document.querySelectorAll('.name')];
const st = {
  finish: ['timber', 'card', 'first'].includes(Q.get('finish')) ? Q.get('finish') : 'timber',
  xray: Q.get('xray') === '1', html: Q.get('html') === '1', coarse: Q.get('trace') === 'coarse', k: Q.get('slow') === '1' ? 4 : 1,
  frozen: ['flat', 'rest'].includes(Q.get('pose')) ? Q.get('pose') : null, proof: false,
};
// Sam's pick (picks22): the title in timber, the names in card. The first pick (picks21): relief title, timber names.
const COMBO = { timber: { title: 'timber', names: 'cardSmall' }, card: { title: 'card', names: 'cardSmall' }, first: { title: 'relief', names: 'timberSmall' } };
const TIMES = { fade: [0.45, 0.4], rise: [0.7, 1.7], tilt: [0.6, 3.4], sun: [0.4, 4.4], idle: 5 };   // [start, length] in s
const POSE = { flat: { tilt: 0, yaw: 0 }, rest: { tilt: 42, yaw: -10 }, restPhone: { tilt: 38, yaw: -8 } };
const SUN = { from: { elev: 62, az: -90 }, to: { elev: 22, az: -205 } };   // degrees: the sun drops low and swings round to the upper left
const D2R = Math.PI / 180;

// ---- renderers: WebGL on top, CSS3D under it, one camera ----------------------------------------------------------
const gl = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, alpha: true });
gl.setPixelRatio(Math.min(devicePixelRatio, 2));
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.3;   // Ferrow's
gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
gl.setClearColor(0x000000, 0);
const css = new CSS3DRenderer(); css.domElement.className = 'css3d'; stage.insertBefore(css.domElement, $('#gl'));
document.documentElement.classList.add('is-3d');

const scene = new THREE.Scene(), cssScene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 10, 200000);     // world units are the sheet's CSS pixels
sheet.style.margin = '0';
const sheetObj = new CSS3DObject(sheet); cssScene.add(sheetObj);
const desk = document.createElement('div'); desk.className = 'desk'; desk.setAttribute('aria-hidden', 'true');
const deskObj = new CSS3DObject(desk); deskObj.position.z = -3; deskObj.scale.setScalar(2.5); cssScene.add(deskObj);
const frame = new THREE.Group(); frame.name = 'sheet frame (layout px, y up)'; scene.add(frame);   // at the sheet's top-left corner

// Ferrow's low warm light: a golden-hour sun, a soft sky for the fill.
const sun = new THREE.DirectionalLight(0xffd2a0, 4.6);
sun.castShadow = true; sun.shadow.mapSize.setScalar(innerWidth < 700 ? 2048 : 4096);
sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.25; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xdfe8f5, 0xcfc6b8, 0.16); hemi.position.set(0, 0, 1); scene.add(hemi);
const dirOf = (elev, az) => new THREE.Vector3(Math.cos(elev * D2R) * Math.cos(az * D2R), Math.cos(elev * D2R) * Math.sin(az * D2R), Math.sin(elev * D2R));
{ const sky = new THREE.Scene(), s = dirOf(SUN.to.elev, SUN.to.az);
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { sun: { value: s } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; void main(){ vec3 n = normalize(d); float h = n.z;
      vec3 zen = vec3(0.56, 0.63, 0.76), hor = vec3(1.0, 0.94, 0.86) * 1.15, gnd = vec3(0.46, 0.44, 0.41);
      vec3 c = h > 0.0 ? mix(hor, zen, pow(h, 0.5)) : mix(hor * 0.45, gnd, pow(-h, 0.35));
      float k = max(dot(n, sun), 0.0); c += vec3(1.0, 0.84, 0.64) * (pow(k, 18.0) * 1.2 + pow(k, 300.0) * 14.0);
      gl_FragColor = vec4(c, 1.0); }` })));
  const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(sky, 0.03).texture; pm.dispose(); }
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ color: 0x2a1f17, opacity: 0.22, depthWrite: false }));
ground.receiveShadow = true; ground.position.z = 0.1; ground.renderOrder = 1; scene.add(ground);

// ---- the letters ----------------------------------------------------------------------------------------------------
const blocks = { title: null, names: [] };   // { traced, group, lines, edges }
let W = 0, H = 0, built = null;
function disposeBlock(b) {
  if (!b) return;
  b.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = [].concat(o.material || []); ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
  b.lines.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  if (b.edges) b.edges.geometry.dispose();
  frame.remove(b.group, b.lines); if (b.edges) frame.remove(b.edges);
}
function makeBlock(el, finish, grainPx) {
  const traced = trace(runsFromDom(el, sheet), { pxPerEm: st.coarse ? 60 : 300 });
  const group = buildLetters(traced, { finish, grainPx });
  const lines = outlines(traced); lines.visible = false;
  frame.add(group, lines);
  return { el, traced, group, lines, edges: null, finish };
}
function build() {
  const t0 = performance.now();
  disposeBlock(blocks.title); blocks.names.forEach(disposeBlock);
  W = sheet.offsetWidth; H = sheet.offsetHeight;
  frame.position.set(-W / 2, H / 2, 0);
  ground.scale.set(W + 600, H + 600, 1);
  const r = Math.hypot(W, H) / 2 + 80, c = sun.shadow.camera;
  c.left = c.bottom = -r; c.right = c.top = r; c.near = 10; c.far = 8000; c.updateProjectionMatrix();
  const C = COMBO[st.finish], titlePx = parseFloat(getComputedStyle(title).fontSize), grainPx = 0.66 * titlePx;
  blocks.title = makeBlock(title, C.title, grainPx);
  blocks.names = names.map((n) => makeBlock(n, C.names, grainPx));   // timber names share the title's grain scale, as on Ferrow
  built = { ms: performance.now() - t0 };
  applyLook(); drawInset(); return built;
}
const allBlocks = () => [blocks.title, ...blocks.names].filter(Boolean);
function applyLook() {
  for (const b of allBlocks()) {
    if (st.xray && !b.edges) { const m = b.group.userData.mesh; b.edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 28), new THREE.LineBasicMaterial({ color: 0x171615, transparent: true, opacity: 0.5 })); b.edges.position.copy(m.position); b.edges.renderOrder = 5; frame.add(b.edges); }
    if (b.edges) b.edges.visible = st.xray && !st.html && !st.proof;
    b.group.visible = !st.html && !st.proof;
    b.lines.visible = (st.xray || st.html) && !st.proof;
    b.lines.userData.outer.color.set(st.html ? 0x171615 : 0xc8372d); b.lines.userData.hole.color.set(st.html ? 0x171615 : 0x2f5a3f);
  }
  ground.visible = !st.html && !st.proof;
  sheet.classList.toggle('show-html', st.html); sheet.classList.toggle('proof', st.proof);
  document.documentElement.classList.toggle('xray', st.xray);
}
// X-ray inset: the canvas the title was traced from.
function drawInset() {
  const tr = blocks.title.traced, cv = $('#xr-canvas'), c = cv.getContext('2d'), w = cv.width, h = Math.round(w * tr.canvas.height / tr.canvas.width);
  cv.height = h; c.fillStyle = '#f4f1e9'; c.fillRect(0, 0, w, h); c.imageSmoothingEnabled = true; c.drawImage(tr.canvas, 0, 0, w, h);
  const s = stats();
  $('#xr-cap').textContent = `Traced from this canvas: ${tr.canvas.width} × ${tr.canvas.height} px, ${tr.pxPerEm} px per em of the ${tr.fontPx} px title. ` +
    `${s.title.loops} loops (${s.title.outers} outsides, ${s.title.holes} holes), ${s.title.triangles.toLocaleString('en')} triangles, traced in ${s.title.traceMs} ms.`;
}

// ---- camera poses, fitted to the stage -------------------------------------------------------------------------------
const tmp = new THREE.PerspectiveCamera(30, 1, 10, 200000);
function place(cam, p) {
  const th = p.tilt * D2R, ph = p.yaw * D2R;
  const dir = new THREE.Vector3(Math.sin(th) * Math.sin(ph), -Math.sin(th) * Math.cos(ph), Math.cos(th));
  const up = new THREE.Vector3(-Math.sin(ph), Math.cos(ph), 0);
  const right = new THREE.Vector3().crossVectors(up, dir).normalize(), cup = new THREE.Vector3().crossVectors(dir, right);
  const shift = right.multiplyScalar(p.sx).add(cup.multiplyScalar(p.sy));
  cam.up.copy(up); cam.position.copy(dir).multiplyScalar(p.R).add(shift); cam.lookAt(shift); cam.updateMatrixWorld();
}
let SW = 1, SH = 1, fits = {};
// The sheet is fitted as large as it goes inside the stage, clear of the panel on wide screens: a few target
// centres are tried and the one that lets the camera come closest wins.
function fit(p, inset = 0) {
  const wide = innerWidth >= 1100, m = wide ? 36 : 14, f = (SH / 2) / Math.tan(15 * D2R), e = inset;
  const pts = [[e, e], [W - e, e], [W - e, H - e], [e, H - e]].map(([x, y]) => new THREE.Vector3(x - W / 2, H / 2 - y, 0));
  let pr = null;
  if (wide) { const a = $('.panel').getBoundingClientRect(), s = stage.getBoundingClientRect(); pr = [a.left - s.left - 20, a.top - s.top - 20, a.right - s.left + 20, a.bottom - s.top + 20]; }
  tmp.aspect = SW / SH; tmp.updateProjectionMatrix();
  const quad = (q) => { place(tmp, q); return pts.map((v) => { const s = v.clone().project(tmp); return [(s.x + 1) / 2 * SW, (1 - s.y) / 2 * SH]; }); };
  const bb = (Q) => [Math.min(...Q.map((c) => c[0])), Math.min(...Q.map((c) => c[1])), Math.max(...Q.map((c) => c[0])), Math.max(...Q.map((c) => c[1]))];
  // a convex quad against a rectangle: separated if any axis (the rectangle's two, the quad's four edge normals) splits them
  const clear = (Q, r) => {
    const R = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], axes = [[1, 0], [0, 1]];
    for (let i = 0; i < 4; i++) { const a = Q[i], b = Q[(i + 1) % 4]; axes.push([a[1] - b[1], b[0] - a[0]]); }
    return axes.some(([ax, ay]) => { const pa = Q.map(([x, y]) => x * ax + y * ay), pb = R.map(([x, y]) => x * ax + y * ay); return Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa); });
  };
  const fits = (Q) => { const b = bb(Q); return b[0] >= m && b[1] >= m && b[2] <= SW - m && b[3] <= SH - m && (!pr || clear(Q, pr)); };
  const targets = [];
  if (wide) for (const fx of [0.36, 0.4, 0.44, 0.48]) for (const fy of [0.42, 0.47, 0.52]) targets.push([SW * fx, SH * fy]);
  else targets.push([SW / 2, SH / 2]);
  let best = null;
  for (const [cx, cy] of targets) {
    let lo = 100, hi = 100000, q = null;
    for (let i = 0; i < 34; i++) {
      const R = Math.sqrt(lo * hi), t = { ...p, R, sx: q ? q.sx : 0, sy: q ? q.sy : 0 };
      for (let j = 0; j < 4; j++) { const b = bb(quad(t)), s = R / f; t.sx += ((b[0] + b[2]) / 2 - cx) * s; t.sy -= ((b[1] + b[3]) / 2 - cy) * s; }
      if (fits(quad(t))) { hi = R; q = t; } else lo = R;
    }
    if (q && (!best || q.R < best.R)) best = q;
  }
  return best || { ...p, R: 4000, sx: 0, sy: 0 };
}
function resize() {
  SW = stage.clientWidth; SH = stage.clientHeight; W = sheet.offsetWidth; H = sheet.offsetHeight;
  gl.setSize(SW, SH, false); css.setSize(SW, SH);
  camera.aspect = SW / SH; camera.updateProjectionMatrix();
  fits = { flat: fit(POSE.flat), rest: fit(SW < 700 ? POSE.restPhone : POSE.rest, innerWidth >= 1100 ? 56 : 0) };   // at rest the sheet's margins may run off the stage
}

// ---- the timeline -------------------------------------------------------------------------------------------------
const clamp = (v) => Math.min(1, Math.max(0, v)), sm = (v) => v * v * (3 - 2 * v);
const easeInOut = (v) => v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2, easeOut = (v) => 1 - Math.pow(1 - v, 3);
const phase = (s, [a, l]) => clamp((s - a) / l);
let t0 = performance.now();
const clock = () => (performance.now() - t0) * RATE / 1000;
const look = { fade: 1, rise: 1, tilt: 1, sun: 1, yaw: 0 };
function timeline(T) {
  const s = T / st.k;
  if (reduced) Object.assign(look, { fade: 1, rise: 1, tilt: 1, sun: 1, yaw: 0 });
  else Object.assign(look, { fade: sm(phase(s, TIMES.fade)), rise: easeOut(phase(s, TIMES.rise)), tilt: easeInOut(phase(s, TIMES.tilt)), sun: easeInOut(phase(s, TIMES.sun)),
    yaw: s > TIMES.idle ? 4 * Math.sin((s - TIMES.idle) / 28 * Math.PI * 2) * sm(clamp((s - TIMES.idle) / 3)) : 0 });
  if (st.frozen) Object.assign(look, { fade: 1, rise: 1, tilt: st.frozen === 'rest' ? 1 : 0, sun: 1, yaw: 0 });
}
const lerp = (a, b, t) => a + (b - a) * t;
function apply() {
  const a = fits.flat, b = fits.rest, t = look.tilt;
  const p = { tilt: lerp(a.tilt, b.tilt, t), yaw: lerp(a.yaw, b.yaw, t) + look.yaw, R: Math.exp(lerp(Math.log(a.R), Math.log(b.R), t)), sx: lerp(a.sx, b.sx, t), sy: lerp(a.sy, b.sy, t) };
  place(camera, p); look.pose = p;
  const d = dirOf(lerp(SUN.from.elev, SUN.to.elev, look.sun), lerp(SUN.from.az, SUN.to.az, look.sun));
  sun.target.position.set(0, 0, 0); sun.position.copy(d).multiplyScalar(3000); look.sunDir = d;
  for (const blk of allBlocks()) {
    const { mesh, shadow, bevel, finish } = blk.group.userData, r = Math.max(0.002, look.rise);
    mesh.scale.z = r; mesh.position.z = bevel * r + 0.0012 * blk.traced.fontPx;
    if (blk.edges) { blk.edges.scale.z = r; blk.edges.position.z = mesh.position.z; }
    shadow.material.opacity = finish.shadow.opacity * look.rise * look.fade;
    const fading = look.fade < 1;
    for (const m of [].concat(mesh.material)) { if (m.transparent !== (fading || st.xray)) { m.transparent = fading || st.xray; m.needsUpdate = true; } m.opacity = st.xray ? 0.3 : look.fade; m.depthWrite = !st.xray; }
  }
  sheet.style.setProperty('--ink-a', String(1 - look.fade));
}
function render() { gl.render(scene, camera); css.render(cssScene, camera); }
let raf = 0;
function frame_(now) { timeline(clock()); apply(); render(); if (!reduced) raf = requestAnimationFrame(frame_); }
function replay() { t0 = performance.now(); st.frozen = null; window.__demo.ready = performance.now(); timeline(0); apply(); render(); }
function redraw() { if (reduced) frame_(); }

// ---- panel ----------------------------------------------------------------------------------------------------------
const NOTES = {
  intro: 'The title and the three names are real HTML text. Each is painted again into a canvas, traced and extruded where it stands. Then the sheet tilts and a low sun shows the height.',
  replay: 'From the flat page again: the HTML text fades into the traced letters, they rise to 0.12 em, the camera tilts 42 degrees and the sun drops to 22 degrees.',
  slow: (on) => on ? 'Four times slower. Watch the letters keep their place while they rise.' : 'Real time: the letters are up by 2.4 s and the camera settles at 4 s.',
  xray: (on) => on ? 'Red lines are the traced outsides, green ones the holes (the O, e, a, o, b, d and g of the title). The wires are the extruded blocks. Under these notes is the canvas the title was traced from.' : 'X-ray off.',
  html: (on) => on ? 'Red is the browser’s own HTML text, the black line is what the tracer found in the canvas copy. They sit on each other at any angle of the camera.' : 'The letters stand on their text again. The HTML stays underneath, invisible, for screen readers.',
  finish: {
    timber: 'Sam’s pick: the title in larch blocks 0.12 em deep with sanded edges, the small names in black card 0.03 em thick, so they stay crisp.',
    card: 'All in black card: 0.036 em on the title with an edge of 0.0024 em. Crisp and quiet.',
    first: 'The first pick: the title pushed up out of the paper with the ink on the faces that look up, and the names in timber. Sam swapped it: “since the text is so small, it’s hard to read.”',
  },
  trace: { fine: '300 canvas pixels per em, Ferrow’s density (310 on the title, 256 on the names). The outlines follow the curves.', coarse: 'Traced at 60 px per em: the curves turn into facets and the triangle count drops. The canvas scale is the detail.' },
};
const note = $('#note'); let noteHold = 0;
const say = (t) => { note.textContent = t; noteHold = performance.now(); };
const press = (id, on) => $(id).setAttribute('aria-pressed', String(on));
$('#replay').addEventListener('click', () => { replay(); say(NOTES.replay); });
$('#slow').addEventListener('click', () => { st.k = st.k === 1 ? 4 : 1; press('#slow', st.k === 4); replay(); say(NOTES.slow(st.k === 4)); });
$('#xray').addEventListener('click', () => { st.xray = !st.xray; press('#xray', st.xray); applyLook(); redraw(); say(NOTES.xray(st.xray)); });
$('#html').addEventListener('click', () => { st.html = !st.html; press('#html', st.html); applyLook(); redraw(); say(NOTES.html(st.html)); });
document.querySelectorAll('input[name="finish"]').forEach((i) => i.addEventListener('change', () => { st.finish = i.value; build(); redraw(); say(NOTES.finish[i.value]); }));
document.querySelectorAll('input[name="trace"]').forEach((i) => i.addEventListener('change', () => { st.coarse = i.value === 'coarse'; build(); redraw(); say(NOTES.trace[i.value]); }));

// ---- start: fonts first (the canvas paints whatever font is loaded, the webfont or the fallback) -------------------
const FONTS = ['300 132px Barlow', '400 18px Barlow', '600 19px "Barlow Condensed"', '500 14px "Barlow Condensed"'];
const fontsIn = Promise.all(FONTS.map((f) => document.fonts.load(f))).then(() => document.fonts.ready);
const fontsOnTime = await Promise.race([fontsIn.then(() => true), new Promise((r) => setTimeout(() => r(false), 3000))]);
resize(); build();
if (!fontsOnTime) fontsIn.then(() => { build(); redraw(); });   // fonts that missed the wait: trace again, or the letters keep the fallback face
let rt = 0;
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); build(); redraw(); }, 160); });   // new layout, new line breaks: trace again

document.querySelector(`input[name="finish"][value="${st.finish}"]`).checked = true;
if (st.coarse) document.querySelector('input[name="trace"][value="coarse"]').checked = true;
press('#slow', st.k === 4); press('#xray', st.xray); press('#html', st.html); applyLook();
say(Q.get('finish') ? NOTES.finish[st.finish] : NOTES.intro);
t0 = performance.now(); timeline(0); apply(); render();
if (!reduced) raf = requestAnimationFrame(frame_);

// ---- the hook for checks and recording ------------------------------------------------------------------------------
function stats() {
  const one = (bs) => {
    const tr = bs.map((b) => b.traced), u = bs[0].group.userData;
    return { fontPx: tr[0].fontPx, pxPerEm: tr[0].pxPerEm, canvas: [tr[0].canvas.width, tr[0].canvas.height], loops: tr.reduce((s, t) => s + t.loops.length, 0),
      outers: tr.reduce((s, t) => s + t.outers.length, 0), holes: tr.reduce((s, t) => s + t.holes.length, 0),
      triangles: bs.reduce((s, b) => s + b.group.userData.triangles, 0), traceMs: +tr.reduce((s, t) => s + t.ms, 0).toFixed(1),
      finish: u.finish.look, depthEm: u.finish.depth, bevelEm: u.finish.bevel, depthPx: +u.depth.toFixed(3), bevelPx: +u.bevel.toFixed(3) };
  };
  return { title: one([blocks.title]), names: one(blocks.names), buildMs: +built.ms.toFixed(1) };
}
const blocksOf = (which) => which === 'title' ? [blocks.title] : blocks.names;
const toScreen = (v) => { const s = v.project(camera), r = stage.getBoundingClientRect(); return [(s.x + 1) / 2 * SW + r.left, (1 - s.y) / 2 * SH + r.top]; };
window.__demo = {
  ready: performance.now(), reduced, st, look, TIMES, FINISHES,
  t: () => clock(),
  stats,
  // freeze the camera at a pose (or 'live' to go back to the timeline) and draw at once
  pose(name) { st.frozen = name === 'live' ? null : name; timeline(clock()); apply(); render(); return { tilt: look.pose.tilt, yaw: look.pose.yaw }; },
  proof(on) { st.proof = !!on; applyLook(); apply(); render(); return st.proof; },
  set(o) { Object.assign(st, o); if ('finish' in o || 'coarse' in o) build(); applyLook(); apply(); render(); return stats(); },
  // the traced outlines at the foot (z = 0), projected: their bounds on screen in CSS px of the viewport
  footBox(which) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    frame.updateMatrixWorld();
    for (const b of blocksOf(which)) for (const l of b.traced.loops) for (const [x, y] of l.pts) {
      const [sx, sy] = toScreen(new THREE.Vector3(x, -y, 0).applyMatrix4(frame.matrixWorld)); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { x0, y0, x1, y1 };
  },
  holes: (which) => blocksOf(which).flatMap((b) => holesPerCharacter(b.traced)),
  // the letters' height: the mesh's extent in z, in the sheet's px, and where the foot sits
  extrusion(which) {
    return blocksOf(which).map((b) => { const m = b.group.userData.mesh; m.geometry.computeBoundingBox(); m.updateMatrixWorld(); const bb = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
      return { fontPx: b.traced.fontPx, finish: b.group.userData.finish, height: +(bb.max.z - bb.min.z).toFixed(3), foot: +bb.min.z.toFixed(3) }; });
  },
  // the contact shadow's alpha along each traced outside (0 to 1, before the material's opacity), and far from the text
  shadowRing(which) {
    const per = [];
    let far = 0;
    for (const b of blocksOf(which)) {
      const s = b.group.userData.shadow, { canvas, k, origin } = s.userData, ctx = canvas.getContext('2d', { willReadFrequently: true }), img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const at = (x, y) => { const px = Math.round((x - origin[0]) * k), py = Math.round((y - origin[1]) * k); return px < 0 || py < 0 || px >= canvas.width || py >= canvas.height ? 0 : img.data[(py * canvas.width + px) * 4 + 3] / 255; };
      for (const o of b.traced.outers) per.push(o.pts.reduce((sum, [x, y]) => sum + at(x, y), 0) / o.pts.length);
      const [bx0, by0] = b.traced.box; far = Math.max(far, at(bx0 - 0.9 * b.traced.fontPx, by0 - 0.9 * b.traced.fontPx));
    }
    return { min: Math.min(...per), mean: per.reduce((s, v) => s + v, 0) / per.length, count: per.length, far };
  },
  // the grain: the larch's stripes run along u, so v must be y on the faces (stripes along the line of text) and
  // 1 - z on every wall and bevel (stripes parallel to the paper, wrapping round the letter). Read from the UVs.
  grain() {
    const m = blocks.title.group.userData.mesh, g = m.geometry, P = g.attributes.position, U = g.attributes.uv, faces = [0, 0], walls = [0, 0];
    for (const gr of g.groups) for (let i = gr.start; i < gr.start + gr.count; i++) {
      const v = U.getY(i);
      if (gr.materialIndex === 0) { faces[1]++; if (Math.abs(v - P.getY(i)) < 1e-3) faces[0]++; }
      else { walls[1]++; if (Math.abs(v - (1 - P.getZ(i))) < 1e-3) walls[0]++; }
    }
    const map = [].concat(m.material)[0].map;
    return { faces: faces[0] / faces[1], walls: walls[0] / walls[1], vertices: [faces[1], walls[1]], tileEm: map ? +(1 / map.repeat.x / blocks.title.traced.fontPx).toFixed(3) : null };
  },
  shown: () => blocks.title.group.visible,
  // the widest bevel (px) the title's thinnest strokes allow, for a bevel asked for in px
  bevelFor: (px) => +bevelThatFits(blocks.title.traced, px).toFixed(3),
  bevelCut: () => allBlocks().some((b) => b.group.userData.bevelCut),
  calls: () => (gl.render(scene, camera), { calls: gl.info.render.calls, triangles: gl.info.render.triangles, textures: gl.info.memory.textures, geometries: gl.info.memory.geometries }),
  // the shape the remix prompt asks every page for (teach/transfer-test probe): one entry per traced element
  blocks() {
    return allBlocks().map((b) => { const u = b.group.userData, which = b === blocks.title ? 'title' : 'names';
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; frame.updateMatrixWorld();
      for (const l of b.traced.loops) for (const [x, y] of l.pts) { const [sx, sy] = toScreen(new THREE.Vector3(x, -y, 0).applyMatrix4(frame.matrixWorld)); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
      return { text: b.traced.text, fontPx: b.traced.fontPx, outsides: b.traced.outers.length, holes: b.traced.holes.length,
        depthPx: u.depth, bevelPx: u.bevel, footBox: { x0, y0, x1, y1 }, shadow: { blurEm: u.finish.shadow.blur, opacity: u.finish.shadow.opacity }, which }; });
  },
  lines: () => allBlocks().reduce((s, b) => s + (b.lines.visible ? b.lines.children.length : 0), 0),
  materials: () => allBlocks().map((b) => [].concat(b.group.userData.mesh.material).map((m) => m.map ? 'map' : m.vertexColors ? 'vertex' : '#' + m.color.getHexString())),
};
