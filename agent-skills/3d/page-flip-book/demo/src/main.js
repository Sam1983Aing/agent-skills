// Page-Flip Book demo: Ferrow's cabin guestbook on a pale oak table, its leaves turned by the scroll. The book, the bend
// rig, the pages and the reader come from the skill's modules (../../assets/book/). This file is the demo around them:
// the table and the evening light, Lenis on the scroll, the first leaf turning by itself, X-ray (the bend rig), the two
// shortcuts to compare (a rigid board, a hinge with a bulge), the labels and the hook for checks and recordings.
import * as THREE from 'three';
import Lenis from 'lenis';
import { buildBook } from '../../assets/book/book.js';
import { drawPages, fontsReady, setTheme, getTheme, paperCanvas, writeEntry } from '../../assets/book/pages.js';
import { createReader, cameraAt, fitClear, follow, clamp } from '../../assets/book/reader.js';
import { NS, leafProfile, arcLength } from '../../assets/book/bend.js';
import { LEAVES, PAGES, reverse, SPREADS, NOTES } from './content.js';
import { buildTable, buildPencil } from './oak.js';

const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const note = $('#note');
const say = (t) => { note.textContent = t; };
const pad2 = (n) => String(n).padStart(2, '0');

// The notes as text first: the canvas pages are hidden from screen readers.
$('#notes').innerHTML = NOTES.map((n) => `<li><blockquote>${n.text}</blockquote><p>${n.sign}, ${n.when}</p></li>`).join('');

let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' }); } catch { renderer = null; }
if (!renderer) { $('#fallback').hidden = false; $('.panel').hidden = true; document.documentElement.classList.add('is-ready'); throw new Error('no WebGL'); }

/* ---------- the room: an oak table in the evening, a lamp to the left behind the book ---------- */
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;   // Ferrow: ACES at 1.3, a little more in the evening
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const ROOM = new THREE.Color(0x231c16);
scene.background = ROOM;
scene.fog = new THREE.Fog(ROOM, 2.4, 6.5);
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.02, 12);

const key = new THREE.SpotLight(0xffd2a1, 9, 0, 0.5, 0.9, 2);   // the reading lamp, 2700 K or so
key.position.set(-0.66, 1.22, -0.5);
key.target.position.set(0.04, 0, 0.03);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 0.6; key.shadow.camera.far = 3.2; key.shadow.focus = 0.9;
key.shadow.bias = -0.00025; key.shadow.normalBias = 0.0018; key.shadow.radius = 3; key.shadow.intensity = 0.72;   // the room's bounce lifts the leaf's shadow on the page under it
scene.add(key, key.target);
scene.add(new THREE.HemisphereLight(0xfff0dc, 0x3b2a1d, 0.5));   // the room's warm bounce
const rim = new THREE.DirectionalLight(0xc6d6ff, 0.28);              // a little dusk from the window, behind right
rim.position.set(1.4, 1.1, -1.6); scene.add(rim);

const table = buildTable();
scene.add(table);
const pencil = buildPencil();
pencil.position.set(0.26, 0, 0.19); pencil.rotation.y = -0.52;
scene.add(pencil);

/* ---------- the book: paint first, then write the pages once the hand is in ---------- */
await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const W = innerWidth < 760 ? 768 : 1024;
const RATIO = 0.25 / 0.185;
const tf = performance.now();
const fontsOk = await fontsReady(2500);
const fontsMs = performance.now() - tf;
const paint = () => drawPages(PAGES, W, RATIO, reverse);
const tp = performance.now();
let drawn = paint();
const pagesMs = performance.now() - tp;
const tb = performance.now();
const book = buildBook({ leaves: LEAVES, pages: drawn.canvases, paperTint: 0xf3ede0 });
const bookMs = performance.now() - tb;
book.group.rotation.y = -0.035;   // laid down by hand, not squared to the table (Ferrow: yaw -0.035)
scene.add(book.group);
const { PW, PH, TOP } = book.dims;
// A late webfont: write the same pages again (Ferrow re-inked its textures the same way).
if (!fontsOk && document.fonts) document.fonts.ready.then(() => { drawn = paint(); drawn.canvases.forEach((cv, p) => book.repaint(p, cv)); });

/* ---------- the reader: scroll to leaves, and the camera ---------- */
const reader = createReader({ leaves: LEAVES });
const INTRO = { delay: 0.5, dur: 1.8 };   // the first leaf turns by itself: half a second after the first frame, 1.8 s long
const st = { P: reduced ? 0 : reader.start, introT: 0, intro: !reduced, k: 1, mode: 'bent', xray: false, scrolled: false };
const modeParam = params.get('mode');
if (['rigid', 'bulge'].includes(modeParam)) st.mode = modeParam;
const track = $('#track');
const sizeTrack = () => { track.style.height = `${Math.round((reader.total + 1) * innerHeight)}px`; };
sizeTrack();
// Ferrow's scroll: Lenis with lerp 0.085 and the wheel at 0.9 (js/main.js). Reduced motion keeps the native scroll.
const lenis = reduced ? null : new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true, autoRaf: false });
const scrollToPx = (px) => { if (lenis) lenis.scrollTo(px, { immediate: true, force: true }); else scrollTo(0, px); };
const scrollP = () => (lenis ? lenis.scroll : scrollY) / innerHeight;

/* ---------- X-ray: the bend rig of the leaf that is turning ---------- */
const xr = new THREE.Group(); xr.visible = false; book.inner.add(xr);
const RED = 0xc8372d;
const lineMat = (opacity, color = RED) => new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity });
const geo = (n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); return g; };
const spineLine = new THREE.Line(geo(2), lineMat(1));
const edges = [new THREE.Line(geo(NS + 1), lineMat(0.95)), new THREE.Line(geo(NS + 1), lineMat(0.95))];
const cross = new THREE.LineSegments(geo((NS + 1) * 2), lineMat(0.24));
const nodes = new THREE.Points(geo(NS + 1), new THREE.PointsMaterial({ color: RED, size: 5, sizeAttenuation: false, depthTest: false, transparent: true }));
const ghost = new THREE.Line(geo(2), new THREE.LineDashedMaterial({ color: 0x171615, dashSize: 0.008, gapSize: 0.004, depthTest: false, transparent: true, opacity: 0.85 }));
const ghostEnd = new THREE.Points(geo(1), new THREE.PointsMaterial({ color: 0x171615, size: 7, sizeAttenuation: false, depthTest: false, transparent: true }));
for (const o of [spineLine, ...edges, cross, nodes, ghost, ghostEnd]) { o.renderOrder = 10; o.frustumCulled = false; xr.add(o); }
let activeLeaf = 0;
function updateXray() {
  const L = book.leaves[activeLeaf], a = L.geos[0].attributes.position.array, y0 = a[1];
  const sp = spineLine.geometry.attributes.position; sp.setXYZ(0, -PH / 2 - 0.025, y0, 0); sp.setXYZ(1, PH / 2 + 0.025, y0, 0); sp.needsUpdate = true;
  for (let j = 0; j < 2; j++) { const e = edges[j].geometry.attributes.position; for (let i = 0; i <= NS; i++) { const k = (j * (NS + 1) + i) * 3; e.setXYZ(i, a[k], a[k + 1], a[k + 2]); } e.needsUpdate = true; }
  const c = cross.geometry.attributes.position, n = nodes.geometry.attributes.position;
  for (let i = 0; i <= NS; i++) { const k0 = i * 3, k1 = (NS + 1 + i) * 3; c.setXYZ(2 * i, a[k0], a[k0 + 1], a[k0 + 2]); c.setXYZ(2 * i + 1, a[k1], a[k1 + 1], a[k1 + 2]); n.setXYZ(i, a[k0], a[k0 + 1], a[k0 + 2]); }
  c.needsUpdate = n.needsUpdate = true;
  const g = ghost.geometry.attributes.position, th = L.theta;   // where a rigid board would be at the same spine angle
  g.setXYZ(0, -PH / 2, y0, 0); g.setXYZ(1, -PH / 2, y0 + PW * Math.sin(th), PW * Math.cos(th)); g.needsUpdate = true;
  ghost.computeLineDistances();
  ghostEnd.geometry.attributes.position.setXYZ(0, -PH / 2, y0 + PW * Math.sin(th), PW * Math.cos(th)); ghostEnd.geometry.attributes.position.needsUpdate = true;
}

/* ---------- one frame ---------- */
const where = { n: $('#spread-n'), of: $('#spread-of'), who: $('#spread-who'), rule: $('#spread-rule') };
where.of.textContent = pad2(LEAVES + 1);
const stats = $('#stats');
let cam = null, state = null, lastSpread = -1, lastStats = 0;
const DEG = 180 / Math.PI;
function measure(L) {   // the numbers the stats line and the checks read off a leaf's own vertices
  const p = L.profile, n = NS, ang = (dz, dy) => Math.atan2(dy, dz);
  const spine = ang(p[2] - p[0], p[3] - p[1]), edge = ang(p[2 * n] - p[2 * n - 2], p[2 * n + 1] - p[2 * n - 1]), chord = ang(p[2 * n] - p[0], p[2 * n + 1] - p[1]);
  return { theta: L.theta, spine, edge, chord, lag: L.theta - chord, arc: arcLength(p) };
}
// The camera for a state. Its numbers are in the book's frame, so they turn with the book's own yaw on the table.
let fit = { zoom: 1, shift: [0, 0] };
function place(s, f = fit) {
  const c = cameraAt(s, { aspect: innerWidth / innerHeight, top: TOP, ...f });
  const yaw = book.group.rotation.y, rot = (v) => new THREE.Vector3(...v).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
  camera.position.copy(rot(c.eye)); camera.lookAt(rot(c.target)); camera.fov = c.fov;
  camera.setViewOffset(innerWidth, innerHeight, -c.offset[0] * innerWidth, -c.offset[1] * innerHeight, innerWidth, innerHeight);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  return c;
}
// Keep the heading, the label and the panel clear (fitClear in reader.js): the open book from both ends of a rest and
// mid-turn, on every resize. On a phone the panel and the label run across the screen and the phone framing handles them.
const KEEP_CLEAR = ['.panel', '.head', '.where'];
function refit() {
  const rects = KEEP_CLEAR.map((sel) => $(sel).getBoundingClientRect()).filter((r) => r.width > 0 && r.width < innerWidth * 0.6);
  const b = book.spreadBox(), corners = [];
  for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) corners.push(new THREE.Vector3(x, b.min.y, z));
  const rest = reader.segs.find((g) => g.type === 'rest'), turn = reader.segs.find((g) => g.type === 'turn' && !g.intro);
  const poses = [0.02, 0.5, 0.98].map((t) => rest.from + (rest.to - rest.from) * t).concat([(turn.from + turn.to) / 2]).map((P) => reader.stateAt(P));
  const project = (s, f) => { place(s, f); return corners.map((v) => { const q = v.clone().project(camera); return [(q.x * 0.5 + 0.5) * innerWidth, (-q.y * 0.5 + 0.5) * innerHeight]; }); };
  fit = fitClear({ project, poses, rects, width: innerWidth });
}

function render(now = performance.now()) {
  state = reader.stateAt(st.P, reduced);
  book.setAngles(state.thetas, { mode: st.mode });
  const turning = state.thetas.findIndex((t) => t > 1e-4 && t < Math.PI - 1e-4);
  activeLeaf = turning >= 0 ? turning : Math.min(LEAVES - 1, state.spread);
  cam = place(state);
  if (st.xray) updateXray();
  renderer.render(scene, camera);
  // the labels
  if (state.spread !== lastSpread) { lastSpread = state.spread; where.n.textContent = pad2(state.spread + 1); where.who.textContent = SPREADS[state.spread].join(' · '); }
  where.rule.style.transform = `scaleX(${((st.P - reader.start) / (reader.total - reader.start)).toFixed(4)})`;
  document.documentElement.classList.toggle('is-pulled', state.pull > 0.5);
  document.documentElement.classList.toggle('show-hint', !st.intro && !st.scrolled && st.P < 0.3);
  if (now - lastStats > 150) {
    lastStats = now;
    const m = measure(book.leaves[activeLeaf]);
    stats.innerHTML = `<span>Leaf <b>${activeLeaf + 1}</b></span><span>Spine <b>${(m.spine * DEG).toFixed(0)}°</b></span><span class="${st.mode === 'bent' ? 'hot' : ''}">Edge trails <b>${(m.lag * DEG).toFixed(0)}°</b></span><span class="${st.mode === 'bulge' ? 'hot' : ''}">Width <b>${(m.arc * 1000).toFixed(1)} mm</b></span>`;
  }
}

/* ---------- the loop: the intro, then the scroll ---------- */
let last = null;
function frame(now) {
  requestAnimationFrame(frame);
  if (last === null) last = now;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  lenis?.raf(now);
  let goal;
  if (st.intro) {
    st.introT += dt * st.k;
    const u = clamp((st.introT - INTRO.delay) / INTRO.dur);
    goal = reader.start * (1 - u);
    if (u >= 1) st.intro = false;
  } else goal = scrollP();
  // a light second weight over Lenis, mostly for the hand-over from the intro to wherever the scroll already is
  st.P = follow(st.P, goal, dt * st.k, 0.08);
  render(now);
}
addEventListener('scroll', () => { if (scrollY > 30) st.scrolled = true; if (reduced) { st.P = scrollP(); render(); } }, { passive: true });

/* ---------- controls ---------- */
const NOTES_UI = {
  start: 'The first leaf turns by itself. Scroll to turn the next ones, and back up to turn them back.',
  still: 'Reduced motion: no turning. The scroll cuts from spread to spread at the middle of each turn.',
  replay: 'From the title page again: the first leaf lifts at the spine, curls over and lands.',
  slow: (on) => (on ? 'A quarter speed: the first leaf, the weight on the scroll and the hand-over all run four times slower.' : 'Full speed.'),
  xray: (on) => (on ? 'Red: the spine line and the 33 nodes across the turning leaf, one segment between each pair. Dashed: where a rigid board would be at the same spine angle. The gap is the free edge trailing.' : 'X-ray off.'),
  bent: 'Bent sheet: each segment gets its own angle, falling off toward the free edge. The leaf keeps its 185 mm and the edge trails the spine.',
  rigid: 'Rigid board: one angle for the whole leaf. It keeps its width, but it swings like a lid, with no curl and no trailing edge.',
  bulge: 'Hinge and bulge: the board plus a bow pushed along its normal. It looks bent, but the edge never trails and the page stretches up to 8 percent (watch the width).',
};
function setSlow(on) { st.k = on ? 0.25 : 1; if (lenis) lenis.options.lerp = 0.085 * st.k; $('#slow').setAttribute('aria-pressed', String(on)); }
function setXray(on) { st.xray = on; xr.visible = on; $('#xray').setAttribute('aria-pressed', String(on)); if (on) updateXray(); }
function setMode(m) { st.mode = m; const r = document.querySelector(`input[name="mode"][value="${m}"]`); if (r) r.checked = true; }
function replay() {
  scrollToPx(0);
  st.scrolled = false;
  if (reduced) { st.P = 0; render(); return; }
  st.P = reader.start; st.introT = 0; st.intro = true;
}
$('#replay').addEventListener('click', () => { replay(); say(reduced ? NOTES_UI.still : NOTES_UI.replay); });
$('#slow').addEventListener('click', () => { setSlow(st.k === 1); say(NOTES_UI.slow(st.k < 1)); });
$('#xray').addEventListener('click', () => { setXray(!st.xray); say(NOTES_UI.xray(st.xray)); if (reduced) render(); });
document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener('change', () => { setMode(r.value); say(NOTES_UI[r.value]); if (reduced) render(); }));
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  sizeTrack(); lenis?.resize();
  refit(); render();
});

/* ---------- start: compile behind the loading line, then go ---------- */
if (params.get('slow')) setSlow(true);
if (params.get('xray')) setXray(true);
setMode(st.mode);
refit();
render();
await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
document.documentElement.classList.add('is-ready');
say(reduced ? NOTES_UI.still : st.mode === 'bent' ? NOTES_UI.start : NOTES_UI[st.mode]);
if (reduced) render(); else requestAnimationFrame(frame);

// For checks and recordings (demo/check.mjs, scripts/shoot.mjs). ready: the moment the first leaf's clock starts.
const v3 = (v) => v.toArray();
window.__demo = {
  ready: performance.now(), reduced, leaves: LEAVES, pageWidth: PW, pageHeight: PH, top: TOP, fontsOk,
  get state() { return { P: st.P, intro: st.intro, k: st.k, mode: st.mode, xray: st.xray, spread: state.spread, seg: state.seg.type, t: state.t, pull: state.pull, total: reader.total, start: reader.start }; },
  angle: (i) => book.leaves[i].theta,
  angles: () => book.leaves.map((L) => L.theta),
  /** Leaf i's tail edge from the spine to the free edge, world metres, as drawn now. */
  section: (i) => book.section(i),
  /** Leaf i's numbers from its own vertices: spine, free edge and chord angles, how far the edge trails, arc length. */
  measure: (i) => measure(book.leaves[i]),
  /** The bend rig on its own, no scene: a profile [z, y, z, y, ...] for a spine angle and mode. */
  profile: (theta, mode = 'bent') => Array.from(leafProfile(theta, PW, undefined, { mode })),
  /** Leaf i's rest height in the left or right stack (m over the table). */
  restY: (i, left) => book.restY(i, left),
  scrollFor: (i, t) => { const p = reader.scrollFor(i, t); return p === null ? null : p * innerHeight; },
  scrollTo: (px) => { st.intro = false; scrollToPx(px); },
  /** Put the book at position P (screens) at once, no weight, and draw it. */
  at(P) { st.intro = false; st.P = P; scrollToPx(Math.max(0, P) * innerHeight); render(); return this.state; },
  target: () => v3(new THREE.Vector3(...cam.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, book.group.rotation.y)),
  /** The same point in the book's own frame (spine along z, right page on +x). */
  targetLocal: () => [...cam.target],
  eye: () => camera.position.toArray(),
  spreadBox: () => { const b = book.spreadBox(); return { min: v3(b.min), max: v3(b.max) }; },
  /** World points to screen pixels with the camera as drawn. */
  project: (pts) => pts.map((p) => { const q = new THREE.Vector3(...p).project(camera); return [(q.x * 0.5 + 0.5) * innerWidth, (-q.y * 0.5 + 0.5) * innerHeight, q.z]; }),
  layouts: () => drawn.layouts.map((l, p) => l && { page: p, ...l }).filter(Boolean),
  xrayInfo: () => ({ visible: xr.visible, nodes: nodes.geometry.attributes.position.count, leaf: activeLeaf, spineY: spineLine.geometry.attributes.position.getY(0), ghostEnd: [ghost.geometry.attributes.position.getY(1), ghost.geometry.attributes.position.getZ(1)] }),
  /** What it costs: load timings and what the renderer drew in the last frame. */
  fit: () => ({ ...fit }),
  /** The page writer, for checking that a theme carries through. */
  pages: { setTheme, getTheme, paperCanvas, writeEntry },
  info: () => ({ fontsMs, pagesMs, bookMs, pageTexture: [W, Math.round(W * RATIO)], calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs.length, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries }),
  setMode, setXray, setSlow, replay, reader, book, renderer, camera,
};
