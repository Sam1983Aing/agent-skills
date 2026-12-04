// From Flat to 3D, the demo: Ferrow's drawing sheet folded into a corner (plan on the floor, elevation on the back wall,
// section on the right wall). The three fronts leave their drawings together and the cabin exists only where all three
// have passed, in ink first. Then the material sweep crosses it and the trees on the plan stand up.
// The technique is ../../assets/flat-to-3d.js. This file is the demo around it: the story on the scroll (with one
// autoplay on load), the controls, X-ray, the first try's black cut, and the hooks demo/check.mjs measures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flatTo3D, cornerSheet, ss } from '../../assets/flat-to-3d.js';
import { SHEET, CAB, buildCabin, TREES } from '../../assets/cabin.js';
import { makeMaterials } from './look.js';
import { paintNotes, paperMaterial } from './sheet.js';
import { buildTrees, backOut } from './trees.js';

const Q = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STEP = Q.has('step');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const $ = (s) => document.querySelector(s);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const DEG = Math.PI / 180;
const phone = () => innerWidth < 760;
window.__demo = { ready: null };   // no ready time yet: shoot.mjs and check.mjs wait

/* ---------- the story, in screens of scroll (Ferrow v28: 1.56 screens of projection, 0.88 of material) ---------- */
const SCREENS = { lead: 0.3, projection: 1.56, gap: 0.23, material: 0.88, tail: 0.43 };
const TOTAL = Object.values(SCREENS).reduce((a, b) => a + b, 0);                  // 3.4 screens
const U = { p0: SCREENS.lead / TOTAL };
U.p1 = U.p0 + SCREENS.projection / TOTAL; U.m0 = U.p1 + SCREENS.gap / TOTAL; U.m1 = U.m0 + SCREENS.material / TOTAL;
const AUTO = TOTAL * (4.0 / SCREENS.projection);   // the autoplay scrolls at one pace: the projection takes 4 s, 8.7 s in all
const STILL = U.p0 + (U.p1 - U.p0) * 0.62;          // reduced motion: the projection two thirds through, the mechanism in view
const storyAt = (u) => ({ f: ss(U.p0, U.p1, u), m: ss(U.m0, U.m1, u) });
$('.track').style.height = `${(1 + TOTAL) * 100}vh`;

/* ---------- renderer, light ---------- */
await document.fonts.load('600 20px "Barlow Condensed"').catch(() => {});
await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);
await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));   // the loading line paints first
const t0 = performance.now();
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(DPR);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const DESK = new THREE.Color('#1b1a19');
scene.background = DESK;
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 300);
const SUN = new THREE.Vector3(-0.8, 0.5, 0.3).normalize();   // from the left and low: a sun side and a shade side
{ // a soft sky turned into the light that fills every shadow (Ferrow main.js)
  const sky = new THREE.Scene();
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { sun: { value: SUN.clone() } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; void main(){ vec3 n = normalize(d); float h = n.y;
      vec3 zen = vec3(0.56, 0.63, 0.76), hor = vec3(1.0, 0.94, 0.86) * 1.15, gnd = vec3(0.46, 0.44, 0.41);
      vec3 c = h > 0.0 ? mix(hor, zen, pow(h, 0.5)) : mix(hor * 0.45, gnd, pow(-h, 0.35));
      float s = max(dot(n, sun), 0.0); c += vec3(1.0, 0.84, 0.64) * (pow(s, 18.0) * 1.2 + pow(s, 300.0) * 14.0);
      gl_FragColor = vec4(c, 1.0); }`,
  })));
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(sky, 0.03).texture; pm.dispose();
  scene.environmentIntensity = 0.6;
}
const sun = new THREE.DirectionalLight(0xfff1df, 2.3);
const SC = new THREE.Vector3(6.5, 0, 7);
sun.position.copy(SC).addScaledVector(SUN, 40); sun.target.position.copy(SC);
sun.castShadow = true;
{ const c = sun.shadow.camera; c.left = -13; c.right = 13; c.top = 13; c.bottom = -13; c.near = 15; c.far = 75;
  sun.shadow.mapSize.setScalar(phone() ? 2048 : 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3; }
scene.add(sun, sun.target, new THREE.HemisphereLight(0xdfe8f5, 0xcfc6b8, 0.45));

/* ---------- the technique: three drawings, three fronts ---------- */
const { A, B, H } = SHEET;
const cabin = buildCabin();
const SWN = new THREE.Vector3(0.62, 0.2, -0.76).normalize();
const sweepRange = (() => {   // the sweep starts just off the cabin and ends just past it
  const b = cabin.bounds, lo = b.min.clone().add(new THREE.Vector3(-0.8, 0, -0.8)), hi = b.max.clone().add(new THREE.Vector3(0.8, 1, 0.8));
  let a = 1e9, z = -1e9;
  for (const x of [lo.x, hi.x]) for (const y of [lo.y, hi.y]) for (const w of [lo.z, hi.z]) { const d = SWN.x * x + SWN.y * y + SWN.z * w; a = Math.min(a, d); z = Math.max(z, d); }
  return [a - 0.2, z + 0.2];
})();
const ft = flatTo3D({
  drawings: cornerSheet({ A, B, H, section: 'right' }),   // Ferrow's layout: the long section on the right wall
  // how far each front travels: past the ridge and chimney, past the steps, almost across the plan (Ferrow's rule)
  reach: [CAB.ridgeTop + 1.1, CAB.zd + 0.6 + 1.0, A - 0.6],
  sweep: { normal: SWN.toArray(), range: sweepRange },
  colors: { sun: SUN.toArray() },
});

// the cabin: one mesh per material, the ink edges in three pens
const material = makeMaterials(ft, CAB);
const depthMat = ft.depthMaterial();
const model = new THREE.Group(); model.name = 'cabin';
const groups = new Map();
for (const p of cabin.parts) { const k = p.kind + '|' + p.shell; if (!groups.has(k)) groups.set(k, { kind: p.kind, shell: p.shell, geos: [] }); groups.get(k).geos.push(p.geo); }
let tris = 0;
for (const g of groups.values()) {
  const geo = mergeGeometries(g.geos); tris += geo.attributes.position.count / 3;
  const mesh = new THREE.Mesh(geo, material(g.kind, g.shell));
  mesh.castShadow = g.kind !== 'glass'; mesh.receiveShadow = true; mesh.customDepthMaterial = depthMat; mesh.name = g.kind;
  if (g.kind === 'glass') mesh.renderOrder = 2;
  model.add(mesh);
}
const PEN3D = [2.1, 1.3, 0.8];
const ink = new THREE.Group(); ink.name = 'ink';
const inkLines = cabin.edges.map((e, i) => { const l = ft.inkLines(e, { width: PEN3D[i] }); ink.add(l); return l; });   // CSS pixels in r180
const cabinRoot = new THREE.Group(); cabinRoot.add(model, ink); scene.add(cabinRoot);
// X-ray: the parts the fronts have not all reached yet, in faint red
const ghost = new THREE.Group(); ghost.visible = false;
const ghostLines = cabin.edges.map((e) => { const l = ft.inkLines(e, { color: '#e3594b', width: 1, ghost: true, opacity: 0.38 }); ghost.add(l); return l; });
scene.add(ghost, ft.frontGroup);
const proj = ft.projectors(cabin.keyPoints, { width: 1.05, nodeSize: 7 * DPR });
scene.add(proj.group);

// the three drawings, rendered from the model: the plan cut 1.2 m above the floor, the section just short of the ridge
const maxTex = renderer.capabilities.maxTextureSize;
const PPM = Math.min(phone() ? 110 : 160, Math.floor((maxTex - 8) / B));
// Ferrow's three pens (7, 4.2 and 2.4 px at 236 px a metre: 3, 1.8 and 1 cm), drawn 1.4 times as heavy because the
// demo frames the whole sheet from further away than Ferrow's camera ever stood
const drawPens = [7.0, 4.2, 2.4].map((w) => 1.4 * w * PPM / 236);
// the cuts, each measured from its own sheet: the plan 1.2 m above the floor, the section where it crosses the cabin
const CUTS = [[ft.cutAt(0, [0, CAB.cutPlan, 0]), 1e4, 1e4], [1e4, 1e4, 1e4], [1e4, 1e4, ft.cutAt(2, [CAB.cutSec, 0, 0])]];
const drawings = [0, 1, 2].map((i) => ft.renderDrawing(renderer, cabinRoot, i, { ppm: PPM, cut: CUTS[i], lines: inkLines.map((l, k) => ({ material: l.material, width: drawPens[k] })) }));
const notes = paintNotes(phone() ? 100 : 150);
const aniso = renderer.capabilities.getMaxAnisotropy();
const panels = [0, 1, 2].map((i) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paperMaterial(ft, i, drawings[i].texture, notes[i], aniso));
  m.matrixAutoUpdate = false; m.matrix.copy(ft.panelMatrix(i)); m.receiveShadow = true; m.name = ft.drawings[i].name + ' sheet';
  scene.add(m); return m;
});
const desk = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: new THREE.Color('#151413'), roughness: 0.92 }));
desk.rotation.x = -Math.PI / 2; desk.position.set(A / 2, -0.004, B / 2); desk.receiveShadow = true; scene.add(desk);

// trees: each stands up out of its plan symbol when the sweep reaches it (Ferrow: 4.5 m further, over 3.2 m)
const trees = buildTrees(); trees.forEach((t) => scene.add(t));
const treeD = TREES.map((t) => SWN.x * t.x + SWN.z * t.z);
// Ferrow runs the trees' sweep 4.5 m past the cabin's. Run it further if a symbol sits so far out that it would still
// be growing (over 3.2 m) when the story ends.
const TREE_END = Math.max(sweepRange[1] + 4.5, Math.max(...treeD) + 3.2);
function growTrees(m) {
  const sw = m <= 0 ? -1e4 : sweepRange[0] + (TREE_END - sweepRange[0]) * m;
  let grown = 0;
  trees.forEach((t, i) => {
    const g = m <= 0 ? 0 : m >= 1 ? 1 : backOut((sw - treeD[i]) / 3.2), k = 0.55 + 0.45 * clamp01(g);
    t.visible = g > 0.001; t.scale.set(k, Math.max(g, 1e-3), k); t.userData.g = g; if (g > 0.98) grown++;
  });
  return grown;
}
// X-ray: the sweep plane while it crosses
const sweepPlane = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color('#e3594b') } },
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 v; uniform vec3 uC; void main(){ vec2 g = abs(fract(v * 15.0) - 0.5) / fwidth(v * 15.0);
    float grid = 1.0 - min(min(g.x, g.y), 1.0); float fall = 1.0 - smoothstep(0.2, 0.5, length(v - 0.5));
    gl_FragColor = vec4(uC, (0.05 + 0.2 * grid) * fall); }`,
}));
sweepPlane.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), SWN); sweepPlane.visible = false; sweepPlane.renderOrder = 9;
scene.add(sweepPlane);

const buildMs = performance.now() - t0;

/* ---------- camera: one framing, a slow drift with the story ---------- */
const TARGET = new THREE.Vector3(7.3, 2.1, 6.5);
function placeCamera(u) {
  const w = innerWidth, h = innerHeight, ph = phone(), aspect = w / h;
  const fov = ph ? 34 : 30, vf = fov * DEG / 2, hf = Math.atan(Math.tan(vf) * aspect);
  const R = ph ? 7.4 : 7.5;                              // the cabin, its deck and a margin of paper
  const dist = R / Math.sin(Math.min(vf, hf * (ph ? 1.08 : 1.0))) * (1.04 - 0.07 * u);
  const yaw = (-37 - 5 * u) * DEG, pitch = (31 - 3 * u) * DEG;
  camera.fov = fov; camera.aspect = aspect;
  camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(TARGET);
  camera.up.set(0, 1, 0); camera.lookAt(TARGET);
  camera.near = Math.max(0.5, dist - 30); camera.far = dist + 60;
  // desktop: the scene a little left of the panel. Phone: up, over the caption and the panel
  if (ph) camera.setViewOffset(w, h, 0, h * 0.2, w, h); else camera.setViewOffset(w, h, w * 0.085, -h * 0.01, w, h);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);   // LineSegments2 reads the viewport for its pens (CSS pixels)
  document.documentElement.style.setProperty('--panel-h', $('.panel').offsetHeight + 'px');
}
addEventListener('resize', resize); resize();
new ResizeObserver(() => document.documentElement.style.setProperty('--panel-h', $('.panel').offsetHeight + 'px')).observe($('.panel'));   // the note changes length

/* ---------- state, clock, scroll ---------- */
const st = { u: 0, target: 0, playing: false, playT: 0, k: 1, xray: Q.has('xray'), mode: Q.get('mode') === 'first' ? 'black' : 'grey', clock: 0, f: 0, m: 0, grown: 0, nodes: 0 };
const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
const scrollU = () => clamp01(scrollY / maxScroll());
const toScroll = (u) => window.scrollTo(0, Math.round(u * maxScroll()));
function play() { st.playing = true; st.playT = 0; st.u = st.target = 0; toScroll(0); window.__demo.ready = performance.now(); }
function stop() { if (!st.playing) return; st.playing = false; st.target = st.u; }
addEventListener('scroll', () => { if (!st.playing) st.target = scrollU(); }, { passive: true });
addEventListener('wheel', stop, { passive: true });
addEventListener('touchstart', stop, { passive: true });
addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key) && !e.target.closest('input')) stop(); });
canvas.addEventListener('pointerdown', stop);

/* ---------- controls ---------- */
const slider = $('#story'), out = $('#storyOut'), note = $('#note');
slider.addEventListener('input', () => { stop(); st.u = st.target = slider.value / 1000; toScroll(st.u); apply(st.u); });
$('#replay').addEventListener('click', () => { if (reduced) { st.u = st.target = STILL; toScroll(STILL); } else play(); });
$('#slow').addEventListener('click', (e) => { st.k = st.k === 1 ? 0.25 : 1; e.currentTarget.setAttribute('aria-pressed', String(st.k !== 1)); });
const xrayBtn = $('#xray');
function setXray(on) { st.xray = on; xrayBtn.setAttribute('aria-pressed', String(on)); document.body.classList.toggle('xray', on); }
xrayBtn.addEventListener('click', () => setXray(!st.xray));
function setMode(m) { st.mode = m; ft.uniforms.uFtCutBlack.value = m === 'black' ? 1 : 0; const r = document.querySelector(`input[name=cut][value=${m}]`); if (r) r.checked = true; }
document.querySelectorAll('input[name=cut]').forEach((r) => r.addEventListener('change', () => setMode(r.value)));
setMode(st.mode); setXray(st.xray);
if (Q.has('slow')) $('#slow').click();

/* ---------- the page around the story ---------- */
const capP = $('#capP'), capM = $('#capM'), chip = $('#chip'), rail = $('.rail');
const railAt = [U.p0, U.m0, 1.01];   // Sheet, Projection, Material
[...rail.children].forEach((li, i) => li.style.setProperty('--w', (Math.min(railAt[i], 1) - (railAt[i - 1] || 0)).toFixed(3)));
const fmt = (v) => v.toFixed(2);
let lastChip = '', lastNote = '';
const labels = { plan: $('#lbPlan'), elev: $('#lbElev'), sec: $('#lbSec'), box: $('#lbBox'), sweep: $('#lbSweep') };
const _v = new THREE.Vector3();
function placeLabel(el, p, on) {
  el.style.opacity = on ? 1 : 0; if (!on) return;
  _v.copy(p).project(camera);
  el.style.transform = `translate(${((_v.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - _v.y) / 2 * innerHeight).toFixed(1)}px)`;
}
function page(u, f, m, t) {
  const mid = (U.p1 + U.m0) / 2;
  capP.style.opacity = (1 - ss(mid - 0.014, mid + 0.002, u)).toFixed(3);   // a short crossfade in the gap
  capM.style.opacity = ss(mid - 0.004, mid + 0.014, u).toFixed(3);
  let c = '';
  if (f <= 0.0005) c = '<span><b>Sheet</b>Plan, elevation, section</span>';
  else if (f < 0.9995) c = `<span><b>Plan</b>${fmt(t[0])} m up</span><span><b>Elevation</b>${fmt(t[1])} m out</span><span class="wide"><b>Section</b>${fmt(t[2])} m across</span>`;
  else if (m <= 0) c = '<span><b>Projection</b>All three agree</span>';
  else c = `<span><b>Material</b>${st.grown >= trees.length ? 'The trees stand up' : m < 0.6 ? 'The cladding goes on' : 'Roof, glass, the spruce inside'}</span>`;
  if (c !== lastChip) { chip.innerHTML = c; lastChip = c; }
  rail.style.setProperty('--p', u.toFixed(4));
  let ri = 0; while (ri < railAt.length - 1 && u > railAt[ri]) ri++;
  [...rail.children].forEach((li, i) => li.classList.toggle('on', i === ri));
  if (document.activeElement !== slider) slider.value = Math.round(u * 1000);
  out.textContent = f < 0.9995 ? `Projection ${Math.round(f * 100)}%` : m < 0.9995 ? `Material ${Math.round(m * 100)}%` : 'Built';
  let n;
  if (st.xray && f > 0.0005 && f < 0.9995) n = 'X-ray: the three fronts, and in faint red the parts of the cabin they have not all reached yet. A node marks a corner once all three agree on it.';
  else if (st.xray && m > 0 && m < 1) n = 'X-ray: the sweep plane. Ink ahead of it, charred larch, black steel and oak behind it. The trees stand up 4.5 m behind it.';
  else if (st.mode === 'black' && f < 0.9995) n = 'The first try: the cut filled black while the fronts move. Every rafter and collar they slice flickers into a black bar.';
  else if (f <= 0.0005) n = 'Three drawings of one cabin, rendered from the model itself. Scroll, drag the slider or press Replay.';
  else if (f < 0.9995) n = 'Each front leaves its drawing at its own speed, so all three arrive together. The cabin is drawn only inside the box where all three have passed.';
  else if (m <= 0) n = 'The whole cabin in ink: paper white, the drawing\'s own lines, grey where a front cut it.';
  else n = 'One material, two looks: ink ahead of the sweep, the real materials behind it, a red line where it passes.';
  if (n !== lastNote) { note.textContent = n; lastNote = n; }
  // X-ray labels on the fronts and the box
  const on = st.xray && f > 0.0005 && f < 0.9995, C = ft.corner, N = ft.drawings.map((d) => d.n);
  const at = (a, b, c) => C.clone().addScaledVector(N[0], t[0] * a).addScaledVector(N[1], t[1] * b).addScaledVector(N[2], t[2] * c);
  // each label on its own front, low on the two walls of the box so they never pile up in the middle
  placeLabel(labels.plan, at(1, 0.55, 0.55), on); placeLabel(labels.elev, at(0.1, 1, 0.45), on); placeLabel(labels.sec, at(0.1, 0.55, 1), on); placeLabel(labels.box, at(1, 1, 1), on);
  if (on) { labels.plan.lastChild.textContent = `${fmt(t[0])} m up`; labels.elev.lastChild.textContent = `${fmt(t[1])} m out`; labels.sec.lastChild.textContent = `${fmt(t[2])} m across`; }
  const swOn = st.xray && m > 0.001 && m < 0.999;
  sweepPlane.visible = swOn;
  if (swOn) { sweepPlane.position.copy(TARGET).addScaledVector(SWN, ft.state.sweep - SWN.dot(TARGET)); }
  placeLabel(labels.sweep, sweepPlane.position.clone().add(new THREE.Vector3(0, 3.2, 0)), swOn);
}

/* ---------- the whole scene as a function of u ---------- */
function apply(u) {
  const { f, m } = storyAt(u);
  st.f = f; st.m = m;
  ft.set({ projection: f, material: m });
  cabinRoot.visible = f > 0.0005;
  const t = [f * ft.reach.x, f * ft.reach.y, f * ft.reach.z];
  st.nodes = proj.update(t, ss(0, 0.03, f) * (1 - ss(0, 0.33, m)));
  ghost.visible = st.xray && f < 0.9995;
  ft.fronts.forEach((fm) => { fm.material.uniforms.uFill.value = st.xray ? 0.1 : 0.035; });
  st.grown = growTrees(m);
  placeCamera(u);
  page(u, f, m, t);
}
function advance(ms) {
  const dt = Math.min(ms, 50) / 1000;
  st.clock += dt;
  if (st.playing) {
    st.playT += dt * st.k;
    st.u = st.target = clamp01(st.playT / AUTO); toScroll(st.u);
    if (st.u >= 1) st.playing = false;
  } else if (reduced) st.u = st.target;
  else { st.u += (st.target - st.u) * (1 - Math.exp(-dt * 10 * st.k)); if (Math.abs(st.target - st.u) < 1e-4) st.u = st.target; }
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if (!STEP) advance(now - last);
  last = now;
  apply(st.u);
  renderer.render(scene, camera);
}

/* ---------- start: compile behind the loading line, then play once ---------- */
apply(STILL); renderer.compile(scene, camera); renderer.render(scene, camera);
document.body.classList.add('is-built');
$('#stats').textContent = `${cabin.parts.length} solids in ${model.children.length} meshes, ${Math.round(tris).toLocaleString('en')} triangles. The three drawings are renders of them (${Math.round(buildMs)} ms to build and draw).`;
if (Q.has('u')) { st.u = st.target = clamp01(parseFloat(Q.get('u'))); toScroll(st.u); window.__demo.ready = performance.now(); }
else if (reduced) { st.u = st.target = STILL; toScroll(STILL); window.__demo.ready = performance.now(); }
else play();
requestAnimationFrame(frame);

/* ---------- hooks for demo/check.mjs, the transfer probe and recording ---------- */
// Off-screen renders at the probe size, so every read lines up pixel for pixel.
const PW = Math.round(innerWidth / (phone() ? 1 : 2)), PH = Math.round(innerHeight / (phone() ? 1 : 2));
let floatType = THREE.FloatType;
const posRT = new THREE.WebGLRenderTarget(PW, PH, { type: floatType, depthBuffer: true });
const colRT = new THREE.WebGLRenderTarget(PW, PH, { depthBuffer: true });
const hideable = [ink, ghost, ft.frontGroup, proj.group, sweepPlane, desk, ...panels, ...trees];
function offscreen(rt, fn, { probe = false, keep = [] } = {}) {
  const vis = hideable.map((o) => o.visible), bg = scene.background;
  if (probe) { hideable.forEach((o) => { if (!keep.includes(o)) o.visible = false; }); scene.background = null; ft.uniforms.uFtProbe.value = 1; }
  else { [ft.frontGroup, proj.group, sweepPlane, ghost, ...trees].forEach((o) => { if (!keep.includes(o)) o.visible = false; }); }
  const vp = renderer.getViewport(new THREE.Vector4());
  renderer.setViewport(0, 0, PW, PH); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear();
  fn();
  renderer.render(scene, camera);
  const buf = probe ? new Float32Array(PW * PH * 4) : new Uint8Array(PW * PH * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, PW, PH, buf);
  renderer.setRenderTarget(null); renderer.setViewport(vp); renderer.setClearColor(0x000000, 1);
  hideable.forEach((o, i) => { o.visible = vis[i]; }); scene.background = bg; ft.uniforms.uFtProbe.value = 0;
  return buf;
}
const setFM = (f, m) => () => { ft.set({ projection: f, material: m }); cabinRoot.visible = f > 0.0005; };
const positions = (f, m = 0) => offscreen(posRT, setFM(f, m), { probe: true });
const colours = (f, m) => offscreen(colRT, setFM(f, m));
const restore = () => apply(st.u);
const DN = ft.drawings.map((d) => d.n), C0 = ft.corner;
const distOf = (x, y, z) => DN.map((n) => (x - C0.x) * n.x + (y - C0.y) * n.y + (z - C0.z) * n.z);

// 1. No fragment outside the box, and inside it the cabin is exactly the finished cabin.
function agreement(fs = [0.25, 0.5, 0.75]) {
  placeCamera(st.u);
  const full = positions(1), out = [];
  for (const f of fs) {
    const p = positions(f), t = [f * ft.reach.x, f * ft.reach.y, f * ft.reach.z];
    let drawn = 0, outside = 0, maxOut = 0, inFull = 0, matched = 0;
    for (let i = 0; i < PW * PH; i++) {
      const o = i * 4;
      if (p[o + 3] > 0.5) {
        drawn++;
        const d = distOf(p[o], p[o + 1], p[o + 2]), over = Math.max(d[0] - t[0], d[1] - t[1], d[2] - t[2]);
        if (over > 0.01) { outside++; maxOut = Math.max(maxOut, over); }
      }
      if (full[o + 3] > 0.5) {
        const d = distOf(full[o], full[o + 1], full[o + 2]);
        if (d[0] < t[0] - 0.02 && d[1] < t[1] - 0.02 && d[2] < t[2] - 0.02) {
          inFull++;
          if (p[o + 3] > 0.5 && Math.hypot(p[o] - full[o], p[o + 1] - full[o + 1], p[o + 2] - full[o + 2]) < 0.01) matched++;
        }
      }
    }
    out.push({ f, drawn, outside, maxOut: +maxOut.toFixed(4), inFull, matched });
  }
  restore();
  return { size: [PW, PH], full: full.filter((v, i) => i % 4 === 3 && v > 0.5).length, frames: out };
}
// 2. Sample points of the model, projected to the screen: each is drawn only once all three fronts have passed it.
function points(n = 300, fs = Array.from({ length: 19 }, (_, i) => 0.05 + i * 0.05)) {
  placeCamera(st.u);
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const thick = cabin.parts.filter((p) => p.shell && ['char', 'roof', 'plinth', 'deck', 'steel'].includes(p.kind) && !/step|cap|flue|floor/.test(p.name));
  const full = positions(1), cand = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3();
  for (let k = 0; k < 4000 && cand.length < n; k++) {
    const part = thick[Math.floor(rnd() * thick.length)], pos = part.geo.attributes.position, tri = Math.floor(rnd() * pos.count / 3);
    a.fromBufferAttribute(pos, tri * 3); b.fromBufferAttribute(pos, tri * 3 + 1); c.fromBufferAttribute(pos, tri * 3 + 2);
    let r1 = rnd(), r2 = rnd(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
    const P = a.clone().multiplyScalar(1 - r1 - r2).addScaledVector(b, r1).addScaledVector(c, r2);
    q.copy(P).project(camera); if (Math.abs(q.x) > 0.98 || Math.abs(q.y) > 0.98) continue;
    const px = Math.floor((q.x + 1) / 2 * PW), py = Math.floor((q.y + 1) / 2 * PH), o = (py * PW + px) * 4;
    if (full[o + 3] < 0.5 || Math.hypot(full[o] - P.x, full[o + 1] - P.y, full[o + 2] - P.z) > 0.04) continue;   // hidden in the finished cabin
    const d = distOf(P.x, P.y, P.z);
    cand.push({ o, P, fStar: Math.max(d[0] / ft.reach.x, d[1] / ft.reach.y, d[2] / ft.reach.z) });
  }
  let early = 0, late = 0, checked = 0; const ex = [];
  for (const f of fs) {
    const p = positions(f);
    for (const pt of cand) {
      if (Math.abs(f - pt.fStar) < 0.012) continue;
      const drawn = p[pt.o + 3] > 0.5 && Math.hypot(p[pt.o] - pt.P.x, p[pt.o + 1] - pt.P.y, p[pt.o + 2] - pt.P.z) < 0.04;
      checked++;
      if (drawn && f < pt.fStar) { early++; if (ex.length < 4) ex.push({ f, fStar: +pt.fStar.toFixed(3), P: pt.P.toArray().map((v) => +v.toFixed(2)), drawn }); }
      if (!drawn && f > pt.fStar) { late++; if (ex.length < 4) ex.push({ f, fStar: +pt.fStar.toFixed(3), P: pt.P.toArray().map((v) => +v.toFixed(2)), drawn }); }
    }
  }
  restore();
  return { points: cand.length, frames: fs.length, checked, early, late, examples: ex };
}
// 3. The sweep: behind it every cabin pixel is the finished material, ahead of it the ink stage.
function sweepProbe(m = 0.5) {
  placeCamera(st.u);
  const pos = positions(1, m), sw = ft.state.sweep;
  const ink0 = colours(1, 0), mid = colours(1, m), mat1 = colours(1, 1);
  let behind = 0, bOK = 0, ahead = 0, aOK = 0, lumInk = 0, lumMat = 0, nI = 0, nM = 0;
  const lum = (b, o) => (0.2126 * b[o] + 0.7152 * b[o + 1] + 0.0722 * b[o + 2]) / 255;
  const diff = (x, y, o) => (Math.abs(x[o] - y[o]) + Math.abs(x[o + 1] - y[o + 1]) + Math.abs(x[o + 2] - y[o + 2])) / 3;
  for (let i = 0; i < PW * PH; i++) {
    const o = i * 4; if (pos[o + 3] < 0.5) continue;
    const side = SWN.x * pos[o] + SWN.y * pos[o + 1] + SWN.z * pos[o + 2] - sw;
    lumInk += lum(ink0, o); nI++; lumMat += lum(mat1, o); nM++;
    if (Math.abs(side) < 0.15) continue;
    if (side < 0) { behind++; if (diff(mid, mat1, o) < 4) bOK++; } else { ahead++; if (diff(mid, ink0, o) < 4) aOK++; }
  }
  restore();
  return { m, behind, behindMatch: behind ? bOK / behind : 0, ahead, aheadMatch: ahead ? aOK / ahead : 0, inkLum: lumInk / nI, matLum: lumMat / nM };
}
// 4. The drawings agree with the model: the model's corners land on ink in each drawing, and the drawing's camera and
//    the sheet it is printed on map a point to the same place.
function align() {
  const { x0, z0, W, T, FFL, HE, OVH, Rx, ridgeU, ridgeTop, zf, zd, chimney: CH, cutSec } = CAB, Vr = ridgeTop - ridgeU;
  const ro = (x) => HE + (x - x0);
  const pts = [
    // plan: the walls where the cut passes, the openings, the deck and steps, the flue
    [0, [[x0, 1, z0], [x0 + W, 1, z0], [x0, 1, zf], [x0 + W, 1, zf], [x0, 1, z0 + 3.0], [x0 + 1.0, 1, zf], [x0, 0.3, zd], [x0 + W, 0.3, zd], [x0 + 0.75, 0.1, zd + 0.6], [x0 + 3.35, 1.65, z0 + 3.37]]],
    // elevation: the verge, the door and window, the deck, the chimney
    [1, [[x0 - OVH, HE - OVH, 20], [x0 - OVH, HE - OVH + Vr, 20], [Rx, ridgeTop, 20], [x0 + W + OVH, HE - OVH + Vr, 20], [x0 + 1.0, FFL, 20], [x0 + 2.0, FFL + 2.15, 20], [x0 + 2.6, FFL + 0.5, 20], [x0 + 3.9, FFL + 2.15, 20], [x0, FFL - 0.03, 20], [CH.x0 - 0.05, CH.top + 0.06, 20], [CH.x1 + 0.05, CH.top, 20]]],
    // section: the cut gables, the roof cut and the ridge beyond, the deck, a collar cut across, the chimney
    [2, [[A, 2.0, z0], [A, 2.0, zf], [A, ro(cutSec), z0 - OVH], [A, ridgeTop, z0 - OVH], [A, ridgeTop, zf + OVH], [A, FFL - 0.03, zd], [A, 0.15, zd + 0.6], [A, 3.8, z0 + 1.6], [A, CH.top + 0.06, CH.z0 - 0.05]]],
  ];
  const res = [];
  let worst = 0;
  for (const [i, list] of pts) {
    const rt = drawings[i], w = rt.width, h = rt.height, buf = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
    const cam = ft.camera(i);
    const minInk = (uv, r = 3) => { let mn = 255; const cx = Math.round(uv[0] * w - 0.5), cy = Math.round(uv[1] * h - 0.5);
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (x >= 0 && y >= 0 && x < w && y < h) mn = Math.min(mn, buf[(y * w + x) * 4]); return mn / 255; };
    let hit = 0, paper = 0;
    const centre = ft.toSheet(i, new THREE.Vector3(Rx, 2.5, (z0 + zf) / 2));
    for (const p of list) {
      const P = new THREE.Vector3(...p), uv = ft.toSheet(i, P);
      const n = P.clone().project(cam), err = Math.hypot((n.x + 1) / 2 - uv[0], (n.y + 1) / 2 - uv[1]) * Math.max(ft.drawings[i].w, ft.drawings[i].h);
      worst = Math.max(worst, err);
      if (minInk(uv) < 0.5) hit++;
      // control: the same point 0.35 m further out from the cabin should be bare paper
      const dx = uv[0] - centre[0], dy = uv[1] - centre[1], l = Math.hypot(dx * ft.drawings[i].w, dy * ft.drawings[i].h) || 1;
      if (minInk([uv[0] + dx * ft.drawings[i].w / l * 0.35 / ft.drawings[i].w, uv[1] + dy * ft.drawings[i].h / l * 0.35 / ft.drawings[i].h], 1) > 0.85) paper++;
    }
    res.push({ drawing: ft.drawings[i].name, points: list.length, onInk: hit, controlsOnPaper: paper, texels: [w, h] });
  }
  return { drawings: res, worstMapError: worst };
}
// 5. The first try: a black cut while the fronts move, against the warm grey.
function cutFill(f = 0.5) {
  placeCamera(st.u);
  const pos = positions(f), pos2 = positions(f + 0.006), res = {};
  for (const mode of ['grey', 'black']) {
    ft.uniforms.uFtCutBlack.value = mode === 'black' ? 1 : 0;
    const a = colours(f, 0), b = colours(f + 0.006, 0);
    let n = 0, dark = 0, flips = 0;
    for (let i = 0; i < PW * PH; i++) {
      const o = i * 4; if (pos[o + 3] < 0.5 || pos2[o + 3] < 0.5) continue;
      n++;
      const la = (0.2126 * a[o] + 0.7152 * a[o + 1] + 0.0722 * a[o + 2]) / 255, lb = (0.2126 * b[o] + 0.7152 * b[o + 1] + 0.0722 * b[o + 2]) / 255;
      if (la < 0.12) dark++;
      if (Math.abs(la - lb) > 0.4) flips++;
    }
    res[mode] = { pixels: n, dark: dark / n, flips: flips / n };
  }
  ft.uniforms.uFtCutBlack.value = st.mode === 'black' ? 1 : 0;
  restore();
  return res;
}
// 6. The order: the material never starts before the projection has finished.
function order(n = 400) {
  let worst = 0, firstFull = null, firstMat = null;
  for (let i = 0; i <= n; i++) { const u = i / n, { f, m } = storyAt(u); if (f < 0.9995) worst = Math.max(worst, m); if (firstFull === null && f >= 0.9995) firstFull = u; if (firstMat === null && m > 0) firstMat = u; }
  return { maxMaterialBeforeFull: worst, firstFull, firstMaterial: firstMat, windows: U };
}
// 7. Trees stand up only once the sweep has reached their plan symbol.
function treeCheck(ms = [0.2, 0.4, 0.6, 0.8]) {
  const out = ms.map((m) => {
    growTrees(m); const sw = sweepRange[0] + (TREE_END - sweepRange[0]) * m;
    return { m, trees: trees.map((t, i) => ({ up: t.visible, reached: sw > treeD[i] })) };
  });
  restore();
  return out;
}
function perf(frames = 30) {
  const gl = renderer.getContext(), px = new Uint8Array(4), times = [];
  for (let i = 0; i < frames; i++) { const a = performance.now(); renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); times.push(performance.now() - a); }
  times.sort((a, b) => a - b);
  return { median: +times[frames >> 1].toFixed(2) };
}
// the three drawings as images (for looking at them, and for the check's stills)
function drawingImage(i, max = 1600) {
  const rt = drawings[i], w = rt.width, h = rt.height, buf = new Uint8Array(w * h * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), img = x.createImageData(w, h);
  for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  x.putImageData(img, 0, 0);
  const k = Math.min(1, max / Math.max(w, h)), o = document.createElement('canvas'); o.width = Math.round(w * k); o.height = Math.round(h * k);
  o.getContext('2d').drawImage(c, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}
function seek(u) { st.playing = false; st.u = st.target = clamp01(u); toScroll(st.u); apply(st.u); renderer.render(scene, camera); return window.__demo.state; }
window.__demo = {   // a new object, not Object.assign: assign would copy the state getter's value once
  ready: window.__demo.ready,
  get state() { return { u: st.u, target: st.target, projection: st.f, material: st.m, travelled: [...ft.state.travelled], sweep: ft.state.sweep, playing: st.playing, k: st.k, xray: st.xray, mode: st.mode, grown: st.grown, nodes: st.nodes, clock: st.clock, windows: U, still: STILL }; },
  THREE, renderer, scene, camera, model, ft, ink, cabinRoot, drawings,
  fronts: () => ({ corner: ft.corner.toArray(), axes: DN.map((n) => n.toArray()), travelled: [...ft.state.travelled], reach: ft.reach.toArray() }),
  sweep: () => ({ normal: SWN.toArray(), offset: ft.state.sweep }),
  seek, replay: () => $('#replay').click(), setMode, setXray, step: (ms) => { advance(ms); apply(st.u); renderer.render(scene, camera); },
  agreement, points, sweepProbe, align, cutFill, order, trees: treeCheck, perf, drawingImage, appearsAt: ft.appearsAt(cabin.bounds), probeSize: [PW, PH], floatType,
};
