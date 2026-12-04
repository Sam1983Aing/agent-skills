// Quarter-Turn Maquette demo: three cabins laid out a quarter turn apart about the corner of two paper walls. The
// model never moves. The scroll turns the camera and the sun about the corner by the same angle, which gives the
// picture of the maquette turning under a fixed sun, and each waiting cabin is built by its own rising scan as it comes
// round. turn.js holds the numbers, scan.js the scan, maquette.js the model. This file is the demo around them: the
// scroll and its autoplay, the captions, X-ray (a director's view of the camera and the sun) and the two contrasts.
import * as THREE from 'three';
import Lenis from 'lenis';
import { buildMaquette, CORNER, SC, PAL, SPECS, ORDER, A, B, H } from './maquette.js';
import { maskMaterial } from './scan.js';
import { clamp, turnAt, scanK, scanY, scanAlpha, planK, treeGrow, dolly, captionAt, CAPTIONS, nearestRest, TURN_KEYS } from './turn.js';

const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const note = $('#note');
const say = (t) => { note.textContent = t; };
const isPhone = () => innerWidth < 760 && innerHeight > innerWidth;
const Y = new THREE.Vector3(0, 1, 0);

/* ---------- renderer, sky, sun (Ferrow main.js at story 0.44, the golden hour the turn happens in) ---------- */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color(PAL.desk);
const FOG = new THREE.Fog(PAL.desk, 80, 210);
scene.fog = FOG;
const camera = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 1, 900);
const director = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 1, 1200);

// The low sun of the turn: from the front left of the 50, 17.5 degrees up, warm (Ferrow SUNS at 0.44).
const SUN_DIR = new THREE.Vector3(-0.84, 0.3, 0.45).normalize();
{ // a soft sky with a warm sun in it, turned into the light that fills every shadow (Ferrow main.js)
  const sky = new THREE.Scene();
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { sun: { value: SUN_DIR.clone() } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; void main(){ vec3 n = normalize(d); float h = n.y;
      vec3 zen = vec3(0.56, 0.63, 0.76), hor = vec3(1.0, 0.94, 0.86) * 1.15, gnd = vec3(0.46, 0.44, 0.41);
      vec3 c = h > 0.0 ? mix(hor, zen, pow(h, 0.5)) : mix(hor * 0.45, gnd, pow(-h, 0.35));
      float s = max(dot(n, sun), 0.0); c += vec3(1.0, 0.84, 0.64) * (pow(s, 18.0) * 1.2 + pow(s, 300.0) * 14.0);
      gl_FragColor = vec4(c, 1.0); }`,
  })));
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(sky, 0.03).texture; pm.dispose();
}
const sun = new THREE.DirectionalLight(0xffd2a0, 5.0);
sun.castShadow = true;
{ const c = sun.shadow.camera; c.left = c.bottom = -16; c.right = c.top = 16; c.near = 30; c.far = 130;
  c.updateProjectionMatrix();   // three does this itself only when it first makes the map: a box changed later is ignored without it
  sun.shadow.mapSize.setScalar(2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 3; }
const hemi = new THREE.HemisphereLight(0xdfe8f5, 0xcfc6b8, 0.16);
scene.add(sun, sun.target, hemi);

/* ---------- the maquette (canvas drawings need the fonts first) ---------- */
await Promise.race([
  Promise.all(['500 1em "Barlow Condensed"', '600 1em "Barlow Condensed"', '300 1em Barlow'].map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 2500)),
]).catch(() => {});
const t0 = performance.now();
const M = buildMaquette();
scene.add(M.root);
const buildMs = performance.now() - t0;

/* ---------- the camera: the 50's frame, then turned about the corner ---------- */
// Ferrow main.js buildKeys(), key cC at story 0.44: the 50 from the front left, a 26 degree lens, framed to a box of
// world (fit, width by height in metres) and shifted a little right. The phone frames taller.
const KEYS = {
  desk: { tgt: [6.6, 2.5, 10.4], dir: [0.52, -0.25, -0.82], fov: 26, fit: [21, 16.2], shift: [0, 0.05] },   // Ferrow: fit 18.5 x 14.2, shift 0.05, -0.03 (no panel there)
  phone: { tgt: [6.6, 2.7, 10.4], dir: [0.5, -0.3, -0.81], fov: 26, fit: [11.5, 16], shift: [0, 0.06] },
};
let BASE = null, phone = false;
function frameBase() {
  phone = isPhone();
  const k = phone ? KEYS.phone : KEYS.desk, asp = innerWidth / innerHeight;
  const d = new THREE.Vector3(...k.dir).normalize(), t = Math.tan(k.fov * Math.PI / 360);
  const dist = Math.max(k.fit[1] / 2 / t, k.fit[0] / 2 / (t * asp));
  const z = d.clone().negate(), x = new THREE.Vector3().crossVectors(Y, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
  const fh = 2 * dist * t, fw = fh * asp;
  const look = new THREE.Vector3(...k.tgt).addScaledVector(x, -k.shift[0] * fw).addScaledVector(y, -k.shift[1] * fh);
  BASE = { look, dir: d, dist, fov: k.fov, quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)) };
}
const _q = new THREE.Quaternion(), _p = new THREE.Vector3();
/** The camera at turn phi (radians): the 50's frame, dollied for the cabin coming round, turned about the corner. */
function placeCamera(phi) {
  const k = dolly(phi, phone);
  camera.fov = BASE.fov; camera.aspect = innerWidth / innerHeight;
  camera.position.copy(BASE.look).addScaledVector(BASE.dir, -BASE.dist * k).sub(CORNER).applyAxisAngle(Y, phi).add(CORNER);
  camera.quaternion.copy(BASE.quat).premultiply(_q.setFromAxisAngle(Y, phi));
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
/** The sun at turn phi: the same angle about the same axis, and the shadow box follows the cabin in view. */
const sunDir = new THREE.Vector3(), turnedSC = new THREE.Vector3();
function placeSun(phi) {
  const sp = st.mode === 'sunfixed' ? 0 : phi;
  sunDir.copy(SUN_DIR).applyAxisAngle(Y, sp);
  turnedSC.copy(SC).sub(CORNER).applyAxisAngle(Y, phi).add(CORNER);
  sun.position.copy(turnedSC).addScaledVector(sunDir, 70); sun.target.position.copy(turnedSC); sun.target.updateMatrixWorld();
  scene.environmentRotation.y = sp;    // r162 and later: the sky's warm side turns with the sun (Ferrow, on r160, left it)
}

/* ---------- the reveal: everything read off f, the turn progress ---------- */
const st = { f: 0, deg: 0, sD: 0, auto: false, autoS: 0, k: 1, xray: false, mode: 'turn', clock: 0, pin: null, pinY: 0 };
function revealAt(f) {
  const first = st.mode === 'first';
  for (const key of ['m80', 'm30']) {
    const c = M.cabins[key], k = first ? 1 : scanK(key, f);
    c.k = k; c.scan.value = scanY(k, c.top);
    const on = k > 0.001 && k < 0.999;
    c.plane.visible = on;
    if (on) { c.plane.position.y = c.scan.value; c.plane.material.uniforms.uA.value = scanAlpha(k); }
    // the plan, drawn in from the cabin's back to its steps, before the walls rise on it
    const sh = M.sheets[key], w = first ? 1 : planK(key, f);
    sh.ink.visible = w > 0.001; sh.wipe.constant = 0.6 + w * (B + 0.4) + sh.offset;
    // its elevation on the wall behind, drawn in from the ground up with the scan
    const bk = M.backs[key]; bk.mesh.visible = k > 0.001; bk.cut.constant = k * (H + 0.1);
  }
  M.growTrees((t) => (t.grp === 'm50' || first ? 1 : treeGrow(t.grp, t.rank, t.n, f)));
}
function apply(f) {
  st.f = f; st.deg = turnAt(f);
  const phi = st.deg * Math.PI / 180;
  placeCamera(phi); placeSun(phi); revealAt(f);
}

/* ---------- X-ray: the director's view ---------- */
const X = new THREE.Group(); X.visible = false; scene.add(X);
const lineMat = (color, opacity = 1, dashed = false) => dashed
  ? new THREE.LineDashedMaterial({ color, transparent: true, opacity, dashSize: 0.9, gapSize: 0.6, fog: false, depthTest: false })
  : new THREE.LineBasicMaterial({ color, transparent: true, opacity, fog: false, depthTest: false });
const poly = (pts, mat, closed = false) => { const g = new THREE.BufferGeometry().setFromPoints(closed ? [...pts, pts[0]] : pts); const l = new THREE.Line(g, mat); l.computeLineDistances(); l.renderOrder = 20; X.add(l); return l; };
const circle = (r, y, n = 128) => Array.from({ length: n }, (_, i) => new THREE.Vector3(CORNER.x + r * Math.sin(i / n * Math.PI * 2), y, CORNER.z + r * Math.cos(i / n * Math.PI * 2)));
poly([CORNER.clone(), CORNER.clone().setY(16)], lineMat(PAL.red));                           // the corner: the axis of the turn
const boxes = {};
for (const key of ORDER) {                                                                    // each cabin's box, a quarter turn apart
  const [x0, z0, x1, z1] = M.cabins[key].box, top = M.cabins[key].top;
  poly([new THREE.Vector3(x0, 0.06, z0), new THREE.Vector3(x1, 0.06, z0), new THREE.Vector3(x1, 0.06, z1), new THREE.Vector3(x0, 0.06, z1)], lineMat(PAL.red, 0.95, true), true);
  boxes[key] = new THREE.Box3Helper(new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, top, z1)), new THREE.Color(PAL.red));
  boxes[key].material = lineMat(PAL.red, 0.3); boxes[key].renderOrder = 19; X.add(boxes[key]);
}
const camOrbit = poly(circle(1, 0), lineMat(PAL.paper, 0.6, true), true);
const sunOrbit = poly(circle(1, 0), lineMat('#f0b46a', 0.7, true), true);
const sight = poly([new THREE.Vector3(), new THREE.Vector3()], lineMat(PAL.paper, 0.85));
const sunRay = poly([new THREE.Vector3(), new THREE.Vector3()], lineMat('#f0b46a', 0.9));
const sunBall = new THREE.Mesh(new THREE.SphereGeometry(1.3, 20, 12), new THREE.MeshBasicMaterial({ color: '#ffcf8a', fog: false, depthTest: false }));
sunBall.renderOrder = 21; X.add(sunBall);
const frustum = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat(PAL.paper, 0.95));
frustum.matrixAutoUpdate = false; frustum.renderOrder = 21; X.add(frustum);
function buildFrustum() {        // the camera as a small pyramid, its base 5 m out
  const d = 5, h = Math.tan(BASE.fov * Math.PI / 360) * d, w = h * innerWidth / innerHeight, o = [0, 0, 0];
  const c = [[-w, -h, -d], [w, -h, -d], [w, h, -d], [-w, h, -d]], s = [];
  for (let i = 0; i < 4; i++) s.push(o, c[i], c[i], c[(i + 1) % 4]);
  frustum.geometry.setFromPoints(s.map((p) => new THREE.Vector3(...p)));
}
// The camera and the sun are drawn closer than they are, on their true bearings: the camera at 45 % of its distance
// from the point it frames (about 44 m out), the sun 30 m from the corner (the real light stands 70 m out).
const SUN_R = 30, CAM_S = 0.45;
function frameDirector() {      // from high over the 50's side, both markers' circles in the frame
  const r = SUN_R * Math.cos(Math.asin(SUN_DIR.y)) + 5;
  director.aspect = innerWidth / innerHeight;
  const half = Math.min(15, Math.atan(Math.tan(15 * Math.PI / 180) * director.aspect) * 180 / Math.PI) * Math.PI / 180;
  const dist = r / Math.sin(half);
  director.position.copy(CORNER).addScaledVector(new THREE.Vector3(-0.22, 0.93, 0.28).normalize(), dist);
  director.up.set(0, 1, 0); director.lookAt(CORNER);
  // on a wide screen the panel sits on the right: shift the picture left by half its width (a lens shift)
  const d = phone || innerWidth < 1000 ? 0 : 190;
  if (d) director.setViewOffset(innerWidth, innerHeight, d, 0, innerWidth, innerHeight); else director.clearViewOffset();
  director.updateProjectionMatrix(); director.updateMatrixWorld();
}
const tagsHost = $('#tags');
const tag = (cls, html) => { const el = document.createElement('div'); el.className = `tag ${cls}`; el.innerHTML = html; tagsHost.append(el); return el; };
const QTAGS = [
  { el: tag('', '<b>50</b>0°'), at: M.cabins.m50.centre },
  { el: tag('', '<b>80</b>turned +90°'), at: M.cabins.m80.centre },
  { el: tag('', '<b>Trees</b>180°'), at: new THREE.Vector3(A, 0, 0).add(new THREE.Vector3(6.6, 0, -8.6)) },
  { el: tag('', '<b>30</b>turned −90°'), at: M.cabins.m30.centre },
];
const camTag = tag('cam', '<b>Camera</b>'), sunTag = tag('sun', '<b>Sun</b>');
const _v = new THREE.Vector3();
function putTag(el, at, text) {
  _v.copy(at).project(director);
  if (_v.z > 1) { el.style.visibility = 'hidden'; return; }
  el.style.visibility = 'visible';
  el.style.transform = `translate3d(${((_v.x * 0.5 + 0.5) * innerWidth + 10).toFixed(1)}px, ${((-_v.y * 0.5 + 0.5) * innerHeight - 10).toFixed(1)}px, 0)`;
  if (text !== undefined && el.lastChild.nodeValue !== text) el.lastChild.nodeValue = text;
}
const ONE = new THREE.Vector3(1, 1, 1);
function xrayUpdate() {
  const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(BASE.dist * dolly(st.deg * Math.PI / 180, phone)).add(camera.position);
  const mk = look.clone().lerp(camera.position, CAM_S), r = Math.hypot(mk.x - CORNER.x, mk.z - CORNER.z), rs = SUN_R * Math.cos(Math.asin(SUN_DIR.y));
  camOrbit.geometry.setFromPoints([...circle(r, mk.y), circle(r, mk.y)[0]]); camOrbit.computeLineDistances();
  sunOrbit.geometry.setFromPoints([...circle(rs, SUN_R * SUN_DIR.y + 1), circle(rs, SUN_R * SUN_DIR.y + 1)[0]]); sunOrbit.computeLineDistances();
  frustum.matrix.compose(mk, camera.quaternion, ONE); frustum.matrixWorldNeedsUpdate = true;
  sight.geometry.setFromPoints([mk, look]);
  const sp = CORNER.clone().addScaledVector(new THREE.Vector3(sunDir.x, 0, sunDir.z).normalize(), SUN_R * Math.cos(Math.asin(SUN_DIR.y))).setY(SUN_R * SUN_DIR.y + 1);
  sunBall.position.copy(sp); sunRay.geometry.setFromPoints([sp, turnedSC.clone()]);
  QTAGS.forEach((q) => putTag(q.el, q.at));
  const sunDeg = Math.round(st.mode === 'sunfixed' ? 0 : st.deg);
  putTag(camTag, mk, `${Math.round(st.deg)}°`); putTag(sunTag, sp, `${sunDeg}°`);
}
function hideTags() { for (const el of tagsHost.children) el.style.visibility = 'hidden'; }

/* ---------- render ---------- */
const cap = $('#cap'), capK = $('#cap .k'), capT = $('#cap h2'), capN = $('#cap .n'), chip = $('#chip');
const scrub = $('#scrub'), where = $('#where');
let lastCap = -2, lastWhere = '';
const FACING = [[0, '50'], [90, '80'], [180, 'Trees'], [270, '30'], [360, '50']];
function render() {
  X.visible = st.xray;
  if (st.xray) { scene.fog = null; xrayUpdate(); renderer.render(scene, director); }
  else { scene.fog = FOG; hideTags(); renderer.render(scene, camera); }
  // captions follow the angle
  const c = captionAt(st.deg);
  if (c.i !== lastCap && c.i >= 0) { const d = CAPTIONS[c.i]; capK.textContent = d.k; capT.textContent = d.t; capN.textContent = d.n; chip.innerHTML = `<span><b>${d.k}</b>${d.c[0]}</span><span><b>Sleeps</b>${d.c[1]}</span>`; lastCap = c.i; }
  cap.style.opacity = c.o.toFixed(3);
  cap.style.translate = `0 ${((1 - c.o) * 14).toFixed(1)}px`;
  // the panel follows the turn
  if (document.activeElement !== scrub) scrub.value = String(Math.round(st.sD / TRACK * 1000));
  const near = FACING.reduce((a, b) => (Math.abs(b[0] - st.deg) < Math.abs(a[0] - st.deg) ? b : a));
  const w = Math.abs(near[0] - st.deg) < 0.5 ? `${near[1]} · ${Math.round(st.deg % 360 === 0 && st.deg > 0 ? 360 : st.deg)}°` : `Turning · ${Math.round(st.deg)}°`;
  if (w !== lastWhere) { where.textContent = w; lastWhere = w; }
}

/* ---------- the scroll: Lenis, then the turn follows it (Ferrow: lerp 0.085, then 7 per second) ---------- */
// The track in vh: a short rest on the 50, then the turn over 200 vh (Ferrow: 1/6 of its 1200 vh story), then a tail.
const LEAD = 12, TURN_VH = 200, TAIL = 10, TRACK = LEAD + TURN_VH + TAIL;
const fOf = (s) => clamp((s - LEAD) / TURN_VH);
const sOf = (f) => LEAD + f * TURN_VH;
const lenis = reduced ? null : new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.9, autoRaf: false });
const vh = () => innerHeight / 100;
const scrollVh = () => scrollY / vh();
function scrollToVh(v) { const px = Math.max(0, v) * vh(); if (lenis) lenis.scrollTo(px, { immediate: true, force: true }); else scrollTo(0, px); }
function sizeTrack() { $('#track').style.height = `${Math.round((TRACK + 100) * vh())}px`; }
// Autoplay (the demo's, not the page's: there the visitor scrolls): 18 vh a second, the whole turn in about 12 s.
const AUTO_VH = 18, AUTO_DELAY = 0.5;
function takeOver() { st.pin = null; if (st.auto) { st.auto = false; say(NOTES.takeover); } }
addEventListener('wheel', takeOver, { passive: true, capture: true });
addEventListener('touchstart', (e) => { if (!e.target.closest('.panel')) takeOver(); }, { passive: true, capture: true });
addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key) && !e.target.closest('input, button')) takeOver(); });

/* ---------- controls ---------- */
const NOTES = {
  start: 'Playing the turn. Scroll, or drag the Turn slider, to take over.',
  still: 'Reduced motion: no turning. The scroll cuts from one cabin to the next, each already built and in the same light.',
  takeover: 'Your scroll now. The turn takes 200 vh: out to the 80, past the trees, to the 30, back to the 50. Each cabin rests about 20 vh.',
  replay: 'From the 50 again. The 80 is built as the camera comes round to it, the 30 as it leaves the trees.',
  slow: (on) => (on ? 'A quarter speed: the autoplay and the weight on the scroll.' : 'Full speed.'),
  xray: (on) => (on ? 'X-ray, from above. The camera (white) and the sun (amber), drawn closer than they stand, ride round the corner on one angle. Each cabin waits in its dashed box a quarter turn from the 50, and its scan rises as the camera arrives.' : 'Back in the camera.'),
  turn: 'Quarter turn: the camera and the sun turn by the same angle, so each cabin is seen the way the 50 is, in the same light.',
  sunfixed: 'Sun fixed: only the camera turns. The low sun stays where it was for the 50, so the 80 comes round in the section wall\'s shadow and the 30 turns its shaded side to the camera.',
  first: (n) => `The first try (Ferrow v5, 23 November): the 30 and the 80 built with the 50, out of sight behind the walls. Not quite out of sight: ${n} px of them show past the wall ends at the first view.`,
};
function setSlow(on) { st.k = on ? 0.25 : 1; $('#slow').setAttribute('aria-pressed', String(on)); }
function setXray(on) { st.xray = on; document.documentElement.classList.toggle('xray', on); $('#xray').setAttribute('aria-pressed', String(on)); if (on) frameDirector(); }
function setMode(m) {
  st.mode = m; document.querySelector(`input[name="mode"][value="${m}"]`).checked = true;
  apply(st.f);
}
function replay() { st.pin = null; st.sD = 0; st.autoS = 0; scrollToVh(0); st.auto = !reduced; apply(0); }
$('#replay').addEventListener('click', () => { replay(); say(reduced ? NOTES.still : NOTES.replay); if (reduced) showReduced(0.25); });
$('#slow').addEventListener('click', () => { setSlow(st.k === 1); say(NOTES.slow(st.k < 1)); });
$('#xray').addEventListener('click', () => { setXray(!st.xray); say(NOTES.xray(st.xray)); if (reduced) render(); });
document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener('change', () => {
  setMode(r.value);
  say(r.value === 'first' ? NOTES.first(peek()) : NOTES[r.value]);
  if (reduced) render();
}));
scrub.addEventListener('input', () => { takeOver(); const s = +scrub.value / 1000 * TRACK; scrollToVh(s); if (reduced) showReduced(fOf(s)); });
addEventListener('scroll', () => { if (reduced) showReduced(fOf(scrollVh())); }, { passive: true });
/** Reduced motion: cut to the nearest rest, the cabin there already built. */
function showReduced(f) { const r = nearestRest(f); st.sD = sOf(r.mid); apply(r.mid); render(); }

/* ---------- checks: what of one thing reaches the screen ---------- */
const maskRT = new THREE.WebGLRenderTarget(1, 1);
const FREE = { value: 9e3 };
const maskMats = new Map();
function maskMat(scan, target) {
  let byScan = maskMats.get(scan);
  if (!byScan) maskMats.set(scan, (byScan = {}));
  return (byScan[target] ||= maskMaterial(scan, target, 0));
}
/** Render a flat mask with the scan on (or off), the chosen meshes white and every other solid black, read it back. */
function mask(pick, { hide = true, scale = 0.5, cam = camera } = {}) {
  const w = Math.max(1, Math.round(innerWidth * scale)), h = Math.max(1, Math.round(innerHeight * scale));
  maskRT.setSize(w, h);
  const swaps = [];
  scene.traverse((o) => {
    if (!(o.isMesh || o.isLine || o.isLineSegments) || !o.visible) return;
    if (o.isLine || o.isLineSegments || o.material.transparent || o === sunBall) { swaps.push([o, o.material, true]); o.visible = false; return; }
    const cab = o.userData.cabin, scan = cab && hide ? M.cabins[cab].scan : FREE;
    swaps.push([o, o.material, false]); o.material = maskMat(scan, pick(o));
  });
  const bg = scene.background, fog = scene.fog, auto = renderer.shadowMap.autoUpdate;
  scene.background = new THREE.Color(0); scene.fog = null; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(maskRT); renderer.render(scene, cam); renderer.setRenderTarget(null);
  scene.background = bg; scene.fog = fog; renderer.shadowMap.autoUpdate = auto;
  for (const [o, m, hid] of swaps) { o.material = m; if (hid) o.visible = true; }
  const buf = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(maskRT, 0, 0, w, h, buf);
  let px = 0, x0 = w, y0 = h, x1 = -1, y1 = -1, top = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (buf[i] > 127) { px++; if (x < x0) x0 = x; if (x > x1) x1 = x; const yy = h - 1 - y; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; if (buf[i + 1] > top) top = buf[i + 1]; }
  }
  return { px, frac: px / (w * h), box: px ? [x0 / scale, y0 / scale, (x1 + 1) / scale, (y1 + 1) / scale] : null, top: px ? top / 255 * 12 : null, w, h, buf };
}
/** The median brightness (0 to 255, as shown) of the picked meshes' pixels in the real frame. */
function lum(pick) {
  const dpr = renderer.getPixelRatio(), m = mask(pick, { scale: dpr });
  renderer.render(scene, camera);
  const gl = renderer.getContext(), W = gl.drawingBufferWidth, Hh = gl.drawingBufferHeight, px = new Uint8Array(W * Hh * 4);
  gl.readPixels(0, 0, W, Hh, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const vals = [];
  for (let y = 0; y < Math.min(Hh, m.h); y++) for (let x = 0; x < Math.min(W, m.w); x++) {
    const i = (y * m.w + x) * 4, j = (y * W + x) * 4;
    if (m.buf[i] > 127) vals.push(0.2126 * px[j] + 0.7152 * px[j + 1] + 0.0722 * px[j + 2]);
  }
  vals.sort((a, b) => a - b);
  return { n: vals.length, median: vals.length ? vals[vals.length >> 1] : null };
}
const isCabin = (key, kind) => (o) => o.userData.cabin === key && (!kind || o.userData.kind === kind);
/** How many pixels of the waiting cabins reach the screen at the first view with nothing but the walls to hide them. */
function peek() {
  const keep = st.f; apply(0);
  const n = mask(isCabin('m80'), { hide: false, scale: 1 }).px + mask(isCabin('m30'), { hide: false, scale: 1 }).px;
  apply(keep); render(); return n;
}

/* ---------- resize ---------- */
let resizing = 0;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  frameBase(); buildFrustum(); sizeTrack(); lenis?.resize();
  document.documentElement.style.setProperty('--panel-h', `${Math.round($('.panel').getBoundingClientRect().height + 12)}px`);
  apply(st.f); if (st.xray) frameDirector();
}
addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(() => { const keep = st.sD; resize(); scrollToVh(keep); render(); }, 150); });

/* ---------- start ---------- */
resize();
if (params.get('slow')) setSlow(true);
const m0 = params.get('mode'); if (m0 && ['turn', 'sunfixed', 'first'].includes(m0)) setMode(m0);
const at = params.get('at');
if (reduced) { scrollToVh(sOf(0.25)); showReduced(0.25); say(NOTES.still); }
else if (at !== null) { st.sD = sOf(clamp(+at)); scrollToVh(st.sD); apply(fOf(st.sD)); say(NOTES.takeover); }
else { st.auto = true; st.autoS = 0; say(NOTES.start); apply(0); }
if (params.get('xray')) setXray(true);
render();                                   // the first frame compiles every program, before the clock starts
document.documentElement.classList.add('is-built');

let last = performance.now(), started = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // Page time from the rAF timestamp, capped at a quarter second so a tab back from the background does not jump.
  // A recorder that slows the page with Animation.setPlaybackRate (scripts/shoot.mjs) slows these timestamps too.
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now; st.clock += dt;
  lenis?.raf(now);
  if (st.auto) {
    started += dt;
    if (started > AUTO_DELAY) {
      st.autoS = Math.min(TRACK, st.autoS + AUTO_VH * dt * st.k);
      scrollToVh(st.autoS);
      if (st.autoS >= TRACK) st.auto = false;
    }
  } else started = 0;
  // a check put the turn at an exact f (setTurn): hold it there until the page is scrolled, or the follow would drift it
  // by the rounding of scrollY to whole pixels
  if (st.pin !== null) { if (Math.abs(scrollY - st.pinY) < 1.5) { apply(st.pin); render(); return; } st.pin = null; }
  const target = scrollVh();
  st.sD += (target - st.sD) * (1 - Math.exp(-7 * dt * st.k));
  if (Math.abs(target - st.sD) < 1e-3) st.sD = target;
  apply(fOf(st.sD));
  render();
}
if (!reduced) requestAnimationFrame(frame);

/* ---------- hooks for checks, recordings and the transfer probe ---------- */
const az = (x, z) => Math.atan2(x, z) * 180 / Math.PI;
window.__demo = {
  ready: performance.now(), buildMs, reduced, phone,
  corner: CORNER.toArray(),
  products: [{ name: 'cabin-50', turn: 0 }, { name: 'cabin-80', turn: 90 }, { name: 'cabin-30', turn: -90 }],
  scene, camera, renderer,
  /** Put the turn at progress f (0 to 1) at once, no weight, no autoplay, and draw it. It holds there exactly until the
   *  page is scrolled (or Replay), so measurements made over several calls see the same frame. */
  setTurn(f) { st.auto = false; st.sD = sOf(clamp(f)); scrollToVh(st.sD); st.pin = clamp(f); st.pinY = scrollY; apply(st.pin); render(); return this.state(); },
  state() {
    return { f: st.f, clock: st.clock, turnDeg: st.deg, sunDeg: st.mode === 'sunfixed' ? 0 : st.deg, s: st.sD, auto: st.auto, k: st.k, xray: st.xray, mode: st.mode,
      camera: camera.position.toArray(), sun: sunDir.toArray(),
      scan: Object.fromEntries(ORDER.map((key) => [`cabin-${key.slice(1)}`, M.cabins[key].scan.value])),
      planes: Object.fromEntries(['m80', 'm30'].map((key) => [key, { on: M.cabins[key].plane.visible, y: M.cabins[key].plane.position.y, a: M.cabins[key].plane.material.uniforms.uA.value }])) };
  },
  /** Pixels of a cabin (or one part of it: 'wood' is its deck) that reach the screen now, its screen box and the
   *  highest world height among them. hide: false ignores the scan (what the walls alone would hide). */
  pixels(key, opts = {}) { const m = mask(isCabin(key, opts.kind), opts); delete m.buf; return m; },
  /** The median brightness of a cabin part, or of a quarter's paper sheet ('sheet'), as drawn now. */
  lum(key, kind) { return lum(kind === 'sheet' ? (o) => sheetOf(o) === key : isCabin(key, kind)); },
  /** The camera, seen from a cabin's own frame (its pivot): where it stands and where it looks. */
  view(key) {
    const inv = M.cabins[key].inner.matrixWorld.clone().invert(), S = SPECS[key];
    const c = camera.position.clone().applyMatrix4(inv), mid = new THREE.Vector3(S.ox + S.W / 2, 0, S.oz + S.L / 2);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).transformDirection(inv);
    return { dir: c.clone().sub(mid).normalize().toArray(), dist: c.distanceTo(mid), fwd: fwd.toArray() };
  },
  /** The sun direction in a cabin's own frame. */
  localSun(key) { const inv = M.cabins[key].inner.matrixWorld.clone().invert(); return sunDir.clone().transformDirection(inv).toArray(); },
  /** The turn against the scroll, sampled: [scroll vh, degrees, f]. */
  track(n = 400) { return Array.from({ length: n + 1 }, (_, i) => { const s = i / n * TRACK; return [s, turnAt(fOf(s)), fOf(s)]; }); },
  /** The camera's heading (where it looks, on the ground plane) and the sun's bearing, across the turn. They turn
   *  together when the difference stays put. (The camera's bearing from the corner drifts a little with the dolly.) */
  together(n = 60) {
    const keep = st.f, out = [], fwd = new THREE.Vector3();
    for (let i = 0; i <= n; i++) { apply(i / n); fwd.set(0, 0, -1).applyQuaternion(camera.quaternion); out.push([st.deg, az(fwd.x, fwd.z), az(sunDir.x, sunDir.z)]); }
    apply(keep); return out;
  },
  keys: TURN_KEYS, track_vh: { LEAD, TURN_VH, TAIL, TRACK },
  hold() { st.auto = false; },
  setMode, setXray, setSlow, replay, peek,
  xrayInfo: () => ({ visible: X.visible, tags: [...tagsHost.children].filter((e) => e.style.visibility === 'visible').length, sunBall: sunBall.position.toArray(), director: director.position.toArray() }),
};
function sheetOf(o) { for (const [k, s] of Object.entries(M.sheets)) if (s.mesh === o) return k; return null; }
