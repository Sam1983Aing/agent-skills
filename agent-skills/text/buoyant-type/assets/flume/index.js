// Buoyant Type: 3D letters floating in a glass wave tank. Send a swell and every letter rides it.
// Built from Pelagic Lab v8 (main.ts). createBuoyantType(container, opts) builds the tank inside the
// container, fills it, and returns an API. three.js comes from the page's import map ('three').
//
// The mechanism lives in wave-flume.js: a 256-column shallow-water field along the glass, and every letter
// a rigid body that samples it under seven strips of its base. This file frames it, draws it and wires
// the hands and keys to it.
import * as THREE from 'three';
import { WaveFlumeSimulation, MAX_BUBBLES, WAVE_COLS } from './wave-flume.js';
import { createBuoyantLetters, createHullMaterial, createSparBuoy, createBubbleMesh, HAND_GLYPHS, PAINT } from './glyphs.js';
import { createFlumeOpticalMaterial, createShaftMaterial, FLOOR_Y, PALETTE } from './optics.js';
import { HydroFlumeAudio } from './audio.js';

export { WaveFlumeSimulation, WAVE_COLS, HAND_GLYPHS, PAINT, PALETTE };

const Z_GLASS = 1.15;
const Z_BACK = -2.15;
const CAMERA_FOV = 25;
// The tide may rise further than it falls: sunk too low, the letters would sit on the dock's words
const TIDE_UP = 0.6;
const TIDE_DOWN = -0.42;
const TIDE_STEP = 0.12;

/**
 * Framing numbers from Pelagic Lab v8. wide is any window wider than 0.8 of its height, tall the rest.
 * gap: space between letters (edge to edge). tuck: how much closer an overhanging pair sits (YA, AT...).
 * margin: room kept round the word for tilt and drift. Portrait drops the spar and lifts the waterline.
 */
export const LAYOUT = {
  wide: { gap: 0.24, tuck: 0.26, margin: 0.97, maxDrift: 0.32, maxTilt: 0.6, startDepth: 3.4, lookY: 0.03 },
  tall: { gap: 0.16, tuck: 0.22, margin: 0.64, maxDrift: 0.14, maxTilt: 0.48, startDepth: 1.95, waterline: 0.33 },
  firstTryTilt: 0.4,
  sparGap: 0.64,
  sparHalf: 0.317,
  sparMaxTilt: 0.42,
  minCamZ: 15.55,
  portraitBelow: 0.8,
  topShare: 0.035,
  letterTuck: 0.14,
};
const TUCK_PAIRS = new Set(['YA', 'AY', 'TA', 'AT', 'VA', 'AV', 'WA', 'AW', 'LT', 'LY', 'LV', 'LW', 'FA', 'PA']);

// The lab the letters reflect: an overhead softbox, a warm rim, a soft window in front, teal bounce below
function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const env = new THREE.Scene();
  env.background = new THREE.Color('#DCE8F0');
  const panel = (w, h, color, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color), side: THREE.DoubleSide }));
    m.position.set(...pos);
    if (look === 'down') m.rotation.x = Math.PI * 0.5;
    else if (look === 'up') m.rotation.x = -Math.PI * 0.5;
    else m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(26, 18, '#FFFFFF', [0, 9, 2], 'down');
  panel(14, 10, '#FFE4D4', [-10, 3, 5]);
  panel(18, 7, '#EEF4F8', [0, 3.5, 15]);
  panel(28, 22, '#10A8B5', [0, -8, 0], 'up');
  const rt = pmrem.fromScene(env, 0.04);
  return { texture: rt.texture, dispose: () => { rt.dispose(); pmrem.dispose(); } };
}

/** Where each letter sits along the glass, with optical spacing, the spar after the last letter, all centred. */
function layoutWord(letters, kind, withSpar, spaceBefore = []) {
  const L = LAYOUT[kind];
  const xs = [];
  const tucks = [];
  let x = 0;
  letters.forEach((g, i) => {
    let tuck = 0;
    if (i > 0) {
      const prev = letters[i - 1];
      tuck = TUCK_PAIRS.has(prev.char + g.char) ? L.tuck : 0;
      x += prev.width * 0.5 + L.gap + (spaceBefore[i] || 0) - tuck + g.width * 0.5;
    }
    xs.push(x);
    tucks.push(tuck);
  });
  const left = xs[0] - letters[0].width * 0.5;
  let right = xs[xs.length - 1] + letters[letters.length - 1].width * 0.5;
  let sparX = null;
  if (withSpar) {
    sparX = right + LAYOUT.sparGap;
    right = sparX + LAYOUT.sparHalf;
  }
  const shift = -(left + right) * 0.5;
  return { xs: xs.map((v) => v + shift), sparX: sparX === null ? null : sparX + shift, half: (right - left) * 0.5, tucks };
}

/**
 * Build the tank.
 * @param {HTMLElement} container  positioned element the tank fills (the canvas goes inside it)
 * @param {object} opts
 *   word        'BUOYANT'. Upper case. Letters outside HAND_GLYPHS need font.
 *   font        a three.js Font (FontLoader) for any word. fontScale multiplies its size (1 = cap height 1.84)
 *   spar        { label: '025', font: 'Overpass' } or false. The buoy after the word, wide screens only
 *   dock        the element with the words that sit in the water: the water calms behind it, and a letter
 *               is never pulled or thrown down across it
 *   swellButton, calmButton   buttons to wire (the calm one is enabled only while the tank is stirred)
 *   root        element that gets is-arrived and is-stirred (default: container)
 *   palette     { air: { top, base, low, grid }, water: { surface, mid, deep, floor } }, sRGB hex
 *   paint       { line, crown, below, stripe }: the letters' hull paint, sRGB hex
 *   topClearance  px (or a function returning px) kept clear at the top: letters thrown up stop below it
 *   audio       true. Synthesised splash, slosh and bubbles, unlocked by the first gesture
 *   firstTry    true brings back v7's single smaller crest and 0.4 rad tilt cap (for teaching)
 *   label, describedBy   the canvas's aria-label and aria-describedby
 *   onArrive, onStirred(on), onSwell(dir), onNoWebGL
 * @returns the API, or null without WebGL2
 */
export function createBuoyantType(container, opts = {}) {
  const o = { word: 'BUOYANT', spar: { label: '025', font: 'Overpass' }, audio: true, ...opts };
  const word = String(o.word).toUpperCase();
  const root = o.root || container;
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedQuery.matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'buoyant-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-roledescription', 'wave tank');
  canvas.setAttribute('aria-label', o.label || `A glass wave tank with the word ${word} floating in it`);
  if (o.describedBy) canvas.setAttribute('aria-describedby', o.describedBy);
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'crosshair' });
  // The page styles the focus ring: .buoyant-canvas:focus-visible { outline: ...; outline-offset: -8px }
  container.appendChild(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch {
    canvas.remove();
    o.onNoWebGL?.();
    return null;
  }
  renderer.autoClear = false;

  // 3d-retina-resolution: canvas at device ratio capped at 2, the 3D pass supersampled at 1.5x to 2x,
  // one quality knob that steps down only after sustained slow frames and back up with hysteresis
  let quality = 1;
  const canvasRatio = () => Math.max(1, Math.min(window.devicePixelRatio || 1, 2) * quality);
  const sceneScale = () => Math.max(1, Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2) * quality);

  const scene = new THREE.Scene();
  const studio = buildStudioEnvironment(renderer);
  scene.environment = studio.texture;
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.5, 60.0);
  scene.add(new THREE.HemisphereLight(0xf6faff, 0x0d96a1, 1.05));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.35);
  keyLight.position.set(-3.4, 7.8, 6.8);
  scene.add(keyLight);
  const frontFill = new THREE.DirectionalLight(0xeaf6ff, 0.95);
  frontFill.position.set(4.2, 2.2, 8.5);
  scene.add(frontFill);
  const bounce = new THREE.DirectionalLight(0x1ad2e0, 1.45);
  bounce.position.set(0.4, -6.0, 3.2);
  scene.add(bounce);

  // Pass 1 target: the letters, the spar and the bubbles, supersampled, with a depth texture
  const sceneRT = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: true, stencilBuffer: false, depthTexture: new THREE.DepthTexture(2, 2, THREE.UnsignedIntType),
  });
  // Pass 2 target: god rays at half resolution
  const shaftRT = new THREE.WebGLRenderTarget(2, 2, {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: false, stencilBuffer: false,
  });

  const sim = new WaveFlumeSimulation();
  sim.ambientScale = reducedMotion ? 0 : 1;
  if (reducedMotion) sim.seedCalmIdleState();
  const audio = o.audio ? new HydroFlumeAudio() : null;
  if (audio) {
    sim.callbacks.onSplashThump = (k) => audio.playHydrophoneThump(k);
    sim.callbacks.onBubbleBurst = (size, pan) => audio.playBubblePlops(size, pan);
  }

  // The word. The letter material reads the same live wave texture as the composite (wired below)
  const letterWater = {};
  const hullMat = createHullMaterial(letterWater, o.paint);
  const glyphs = createBuoyantLetters(word, hullMat, { font: o.font, fontScale: o.fontScale });
  const letters = glyphs.filter((g) => !g.space);
  if (!letters.length) throw new Error('Buoyant Type: the word has no letters');
  // Spaces are folded into the gap before the next letter
  const gapBefore = [];
  {
    let pending = 0;
    for (const g of glyphs) {
      if (g.space) { pending += g.width; continue; }
      gapBefore.push(pending);
      pending = 0;
    }
  }
  const pickBoxes = [];
  letters.forEach((g) => {
    scene.add(g.mesh);
    sim.registerBody({ id: g.char, anchorX: 0, width: g.width, draftHalfHeight: g.height * 0.5, mesh: g.mesh });
    pickBoxes.push({ halfW: g.width * 0.5 + 0.06, yMin: -g.height * 0.5 - 0.14, yMax: g.height * 0.5 + 0.06 });
  });
  let spar = null;
  let sparIndex = -1;
  if (o.spar) {
    spar = createSparBuoy(typeof o.spar === 'object' ? o.spar : {});
    scene.add(spar);
    sim.registerBody({ id: 'SPAR', anchorX: 0, width: 0.58, draftHalfHeight: 1.05, isSpar: true, mesh: spar });
    pickBoxes.push({ halfW: 0.34, yMin: -1.42, yMax: 1.82 });
    sparIndex = sim.bodies.length - 1;
  }
  const letterCount = letters.length;
  const layouts = {};
  for (const kind of ['wide', 'tall']) layouts[kind] = layoutWord(letters, kind, !!spar && kind === 'wide', gapBefore);
  letters.forEach((g, i) => { sim.bodies[i].tuckLeft = layouts.wide.tucks[i] > 0 ? LAYOUT.letterTuck : 0; });

  const bubbleMesh = createBubbleMesh(MAX_BUBBLES);
  scene.add(bubbleMesh);

  // Pass 3: the optical composite, and the shaft march that feeds it
  const compositeScene = new THREE.Scene();
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const { material: opticalMat, uniforms: U } = createFlumeOpticalMaterial(sim.waveTexture, o.palette);
  U.uSceneTex.value = sceneRT.texture;
  U.uDepthTex.value = sceneRT.depthTexture;
  U.uShaftTex.value = shaftRT.texture;
  U.uZGlass.value = Z_GLASS;
  U.uZBack.value = Z_BACK;
  letterWater.uWaveTex = U.uWaveTex;
  letterWater.uFlumeHalfWidth = U.uFlumeHalfWidth;
  letterWater.uBaseWaterY = U.uBaseWaterY;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), opticalMat);
  quad.frustumCulled = false;
  compositeScene.add(quad);
  const shaftScene = new THREE.Scene();
  const shaftQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), createShaftMaterial(sim.waveTexture, U));
  shaftQuad.frustumCulled = false;
  shaftScene.add(shaftQuad);

  // X-ray: a 2D overlay of the waterline in the letters' plane and the seven strips under every body
  const xrayCanvas = document.createElement('canvas');
  xrayCanvas.setAttribute('aria-hidden', 'true');
  Object.assign(xrayCanvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', display: 'none' });
  container.appendChild(xrayCanvas);
  const xctx = xrayCanvas.getContext('2d');

  // ---------- Framing ----------
  let portrait = false;
  let kindApplied = '';
  let firstTry = !!o.firstTry;
  let W = 1;
  let H = 1;
  let lookY = 0;
  let halfV = 1;

  function applyKind(kind) {
    portrait = kind === 'tall';
    const L = LAYOUT[kind];
    if (kind !== kindApplied) {
      const lay = layouts[kind];
      for (let i = 0; i < letterCount; i++) {
        const b = sim.bodies[i];
        b.x += lay.xs[i] - b.anchorX;
        b.anchorX = lay.xs[i];
      }
      if (spar && lay.sparX !== null) {
        const s = sim.bodies[sparIndex];
        s.x += lay.sparX - s.anchorX;
        s.anchorX = lay.sparX;
      }
      kindApplied = kind;
    }
    if (spar) {
      const s = sim.bodies[sparIndex];
      if (s.disabled !== portrait) {
        s.disabled = portrait;
        spar.visible = !portrait;
        if (!portrait) { s.x = s.anchorX; s.y = sim.baseWaterY; s.vx = 0; s.vy = 0; }
      }
    }
    sim.maxDrift = L.maxDrift;
    sim.maxTilt = firstTry ? LAYOUT.firstTryTilt : L.maxTilt;
    sim.startDepth = L.startDepth;
  }

  function dockBox() {
    const d = o.dock;
    if (!d || !d.offsetWidth) return null;
    if (d.offsetParent === container) return { top: d.offsetTop, left: d.offsetLeft, width: d.offsetWidth, height: d.offsetHeight };
    const c = container.getBoundingClientRect();
    const r = d.getBoundingClientRect();
    return { top: r.top - c.top, left: r.left - c.left, width: r.width, height: r.height };
  }

  function syncLayout() {
    W = Math.max(container.clientWidth, 1);
    H = Math.max(container.clientHeight, 1);
    const aspect = W / H;
    applyKind(aspect < LAYOUT.portraitBelow ? 'tall' : 'wide');

    renderer.setPixelRatio(canvasRatio());
    renderer.setSize(W, H, false);
    const s = sceneScale();
    const rtW = Math.max(2, Math.floor(W * s));
    const rtH = Math.max(2, Math.floor(H * s));
    sceneRT.setSize(rtW, rtH);
    U.uResolution.value.set(rtW, rtH);
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
    const shW = Math.max(2, Math.ceil(buf.x * 0.5));
    const shH = Math.max(2, Math.ceil(buf.y * 0.5));
    shaftRT.setSize(shW, shH);
    U.uShaftTexel.value.set(1 / shW, 1 / shH);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    xrayCanvas.width = Math.round(W * dpr);
    xrayCanvas.height = Math.round(H * dpr);

    // Fit the word (and the spar) inside the glass at any aspect ratio, with room to heel and drift
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV * 0.5));
    const lay = layouts[portrait ? 'tall' : 'wide'];
    const halfNeeded = lay.half + LAYOUT[portrait ? 'tall' : 'wide'].margin;
    const camZ = Math.max(LAYOUT.minCamZ, halfNeeded / (tanHalfFov * Math.max(aspect, 0.3)));
    halfV = camZ * tanHalfFov;

    // Portrait lifts the waterline to a third of the way down and deepens the tank so its floor's front
    // edge sits just below the screen (caustics to the bottom, no slab)
    lookY = LAYOUT.wide.lookY;
    let floorY = FLOOR_Y;
    if (portrait) {
      lookY = -(0.5 - LAYOUT.tall.waterline) * 2 * halfV;
      floorY = THREE.MathUtils.clamp(lookY - (1.03 - 0.5) * 2 * halfV, -14, FLOOR_Y);
    } else {
      // A long word backs the camera off, and the floor's front edge would rise into view as a hard seam with a
      // dark slab under it. Where the bottom of the screen meets the glass, keep the floor just below that
      const camY = lookY + 0.35;
      const down = Math.atan((camY - lookY) / camZ) + THREE.MathUtils.degToRad(CAMERA_FOV * 0.5);
      const bottomAtGlass = camY - (camZ - Z_GLASS) * Math.tan(down);
      if (bottomAtGlass < FLOOR_Y) floorY = Math.max(-14, bottomAtGlass - 0.05);
    }
    sim.floorY = floorY;
    U.uFloorY.value = floorY;

    camera.aspect = aspect;
    camera.far = camZ + 14; // v1 lost the whole word on a phone: the camera had backed off past a far plane of 45
    camera.position.set(0.0, lookY + 0.35, camZ);
    camera.lookAt(0.0, lookY, 0.0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    // The 256 wave columns span the visible rear wall edge to edge
    const halfWidthBack = (camZ - Z_BACK) * tanHalfFov * aspect;
    sim.flumeHalfWidth = halfWidthBack;
    // A held body stays inside the glass. The letters' front faces sit 0.35 nearer the camera than their centres
    sim.visibleHalfX = (camZ - 0.35) * tanHalfFov * aspect - 0.05;
    const clearPx = typeof o.topClearance === 'function' ? o.topClearance() : (o.topClearance || 0);
    const topShare = Math.max(LAYOUT.topShare, clearPx / H);
    sim.visibleTopY = lookY + halfV * (1 - 2 * topShare);

    const dock = dockBox();
    if (dock) {
      // A letter may not be pulled or thrown down across the dock's words, and the water calms behind them
      sim.grabFloorY = lookY + (0.5 - dock.top / H) * 2 * halfV;
      U.uCalm.value.set((dock.left + dock.width * 0.5) / W, 1 - (dock.top + dock.height * 0.42) / H, (dock.width * 0.5 + 70) / W, (dock.height * 0.5 + 34) / H);
    } else {
      sim.grabFloorY = floorY + 0.3;
      U.uCalm.value.set(0.5, -1, 0, 0);
    }
    U.uFlumeHalfWidth.value = halfWidthBack;
    U.uCameraPos.value.copy(camera.position);
    U.uInvProj.value.copy(camera.projectionMatrixInverse);
    U.uInvView.value.copy(camera.matrixWorld);
  }
  syncLayout();

  let resizeQueued = false;
  const queueResize = () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; syncLayout(); requestRender(); });
  };
  const resizeObserver = new ResizeObserver(queueResize);
  resizeObserver.observe(container);
  let densityQuery = null;
  const watchDensity = () => {
    densityQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    densityQuery.addEventListener('change', () => { queueResize(); watchDensity(); }, { once: true });
  };
  watchDensity();

  // ---------- Pointer: slash the waterline, grab a letter and dunk it ----------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const planeZero = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const planeGlass = new THREE.Plane(new THREE.Vector3(0, 0, 1), -Z_GLASS);
  const hitZero = new THREE.Vector3();
  const hitGlass = new THREE.Vector3();
  const prevSlash = new THREE.Vector2();
  let pointerDown = false;
  let hasPrevSlash = false;

  function updateRays(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    ndc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    raycaster.ray.intersectPlane(planeZero, hitZero);
    raycaster.ray.intersectPlane(planeGlass, hitGlass);
  }
  // Pick proxies: a box per body in its own frame, so hover never raycasts thousands of triangles
  function hitBody() {
    for (let i = 0; i < sim.bodies.length; i++) {
      const b = sim.bodies[i];
      if (b.disabled || b.releaseAt > sim.simTime) continue;
      const dx = hitZero.x - b.x;
      const dy = hitZero.y - b.y;
      const c = Math.cos(-b.rotZ);
      const s = Math.sin(-b.rotZ);
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      const box = pickBoxes[i];
      if (Math.abs(lx) <= box.halfW && ly >= box.yMin && ly <= box.yMax) return i;
    }
    return -1;
  }
  const onPointerDown = (e) => {
    audio?.unlockFromGesture();
    updateRays(e.clientX, e.clientY);
    pointerDown = true;
    prevSlash.set(hitGlass.x, hitGlass.y);
    hasPrevSlash = true;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a stale pointer id must not kill the drag */ }
    const hit = hitBody();
    if (hit >= 0) {
      sim.startBodyGrab(hit, hitZero.x, hitZero.y);
      canvas.style.cursor = 'grabbing';
    } else {
      sim.injectPointerSlash(hitGlass.x, hitGlass.y, 0.0, -0.26, true);
      const water = sim.baseWaterY + sim.sampleEtaAtWorldX(hitGlass.x);
      if (hitGlass.y < water + 0.45) sim.spawnBubbleCluster(hitGlass.x, Math.min(hitGlass.y, water - 0.08), 18, 0.32, 0.4, 1.0, true);
    }
    requestRender();
  };
  const onPointerMove = (e) => {
    const over = e.target === canvas;
    if (!over && !pointerDown && sim.grabbedBodyIndex < 0) { hasPrevSlash = false; return; }
    updateRays(e.clientX, e.clientY);
    if (sim.grabbedBodyIndex >= 0) {
      sim.updateBodyGrab(hitZero.x, hitZero.y);
      prevSlash.set(hitGlass.x, hitGlass.y);
      requestRender();
      return;
    }
    if (!pointerDown) canvas.style.cursor = hitBody() >= 0 ? 'grab' : 'crosshair';
    if (hasPrevSlash) {
      sim.injectPointerSlash(hitGlass.x, hitGlass.y, hitGlass.x - prevSlash.x, hitGlass.y - prevSlash.y, pointerDown);
      requestRender();
    }
    prevSlash.set(hitGlass.x, hitGlass.y);
    hasPrevSlash = true;
  };
  const onPointerUp = () => {
    pointerDown = false;
    if (sim.grabbedBodyIndex >= 0) {
      sim.endBodyGrab();
      canvas.style.cursor = 'grab';
      requestRender();
    }
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  // ---------- Actions ----------
  let swellDirection = 1;
  function swell(direction = swellDirection) {
    audio?.unlockFromGesture();
    sim.sendSwell(direction);
    swellDirection = -direction; // the next one comes from the other end
    o.onSwell?.(direction);
    requestRender();
  }
  function calm() {
    audio?.unlockFromGesture();
    sim.calmFlumeSmoothly();
    requestRender();
  }
  let dunkCursor = -1;
  function dunk(index) {
    audio?.unlockFromGesture();
    const count = spar && !portrait ? letterCount + 1 : letterCount;
    dunkCursor = index === undefined ? (dunkCursor + 1) % count : index;
    sim.dunkBody(dunkCursor);
    requestRender();
  }
  function tide(step) {
    sim.targetBaseWaterY = THREE.MathUtils.clamp(sim.targetBaseWaterY + step * TIDE_STEP, TIDE_DOWN, TIDE_UP);
    requestRender();
  }
  const onClickSwell = () => swell();
  const onClickCalm = () => { calm(); o.swellButton?.focus(); };
  o.swellButton?.addEventListener('click', onClickSwell);
  o.calmButton?.addEventListener('click', onClickCalm);
  if (o.calmButton) o.calmButton.disabled = true;

  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const keys = {
      ArrowLeft: () => swell(-1), ArrowRight: () => swell(1), ArrowUp: () => tide(1), ArrowDown: () => tide(-1),
      ' ': () => dunk(), Enter: () => dunk(), Escape: calm, Home: calm,
    };
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]();
  };
  canvas.addEventListener('keydown', onKey);

  // The calm button and is-stirred appear once the tank is stirred up, and leave when it settles
  let stirred = false;
  function syncStirred() {
    const tideOff = Math.abs(sim.targetBaseWaterY) > 0.01;
    const next = stirred ? sim.waveKineticEnergy > 0.16 || tideOff : sim.waveKineticEnergy > 0.34 || tideOff;
    if (next === stirred) return;
    stirred = next;
    root.classList.toggle('is-stirred', stirred);
    if (o.calmButton) o.calmButton.disabled = !stirred;
    o.onStirred?.(stirred);
  }

  // ---------- X-ray ----------
  const v3 = new THREE.Vector3();
  const strips = [];
  function toScreen(x, y, z = 0) {
    v3.set(x, y, z).project(camera);
    return [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * H];
  }
  function drawXray() {
    const dpr = xrayCanvas.width / W;
    xctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    xctx.clearRect(0, 0, W, H);
    // The waterline the letters feel: the field in their own plane (z 0), not the meniscus on the glass
    xctx.lineWidth = 2;
    xctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    xctx.shadowColor = 'rgba(2, 30, 36, 0.6)';
    xctx.shadowBlur = 4;
    xctx.setLineDash([7, 5]);
    xctx.beginPath();
    const halfX = sim.visibleHalfX + 0.4;
    for (let k = 0; k <= 180; k++) {
      const x = -halfX + (2 * halfX * k) / 180;
      const [sx, sy] = toScreen(x, sim.baseWaterY + sim.sampleEtaAtWorldX(x));
      if (k) xctx.lineTo(sx, sy); else xctx.moveTo(sx, sy);
    }
    xctx.stroke();
    xctx.setLineDash([]);
    xctx.shadowBlur = 0;
    for (const b of sim.bodies) {
      if (b.disabled) continue;
      sim.stripsOf(b, strips);
      // The keel line through the seven sample points
      xctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      xctx.lineWidth = 1;
      xctx.beginPath();
      strips.forEach((s, k) => { const [sx, sy] = toScreen(s.x, s.bottomY); if (k) xctx.lineTo(sx, sy); else xctx.moveTo(sx, sy); });
      xctx.stroke();
      // Each strip: a bar from its base up to the water, as long as the water above it. Longer pushes harder
      for (const s of strips) {
        const [bx, by] = toScreen(s.x, s.bottomY);
        const [, wy] = toScreen(s.x, Math.max(s.waterY, s.bottomY));
        xctx.strokeStyle = `rgba(255, 79, 23, ${0.35 + 0.65 * s.subFrac})`;
        xctx.lineWidth = 3;
        xctx.beginPath();
        xctx.moveTo(bx, by);
        xctx.lineTo(bx, wy);
        xctx.stroke();
        xctx.fillStyle = '#ffffff';
        xctx.beginPath();
        xctx.arc(bx, by, 2.6, 0, Math.PI * 2);
        xctx.fill();
      }
      // The mooring each body is tethered to, on the still waterline
      const [mx, my] = toScreen(b.anchorX, sim.baseWaterY);
      xctx.strokeStyle = 'rgba(17, 25, 32, 0.7)';
      xctx.lineWidth = 1.5;
      xctx.beginPath();
      xctx.moveTo(mx - 5, my);
      xctx.lineTo(mx, my - 5);
      xctx.lineTo(mx + 5, my);
      xctx.lineTo(mx, my + 5);
      xctx.closePath();
      xctx.stroke();
    }
  }

  // ---------- Render loop (pause with the tab, clamp dt, idle under reduced motion once still) ----------
  let timeScale = 1;
  let xray = false;
  let paused = false;
  let frames = 0;
  let wakeFrames = 0;
  let prevMs = performance.now();
  let arrived = false;
  let arriveAt = 1.45;
  const frameTimes = [];
  let lastQualityChange = performance.now();

  function requestRender() { wakeFrames = Math.max(wakeFrames, 90); }
  function stepOnly(dt) {
    sim.step(dt, bubbleMesh);
    audio?.updateSloshEnergy(sim.waveKineticEnergy);
    if (!arrived && sim.simTime > arriveAt) {
      arrived = true;
      root.classList.add('is-arrived');
      o.onArrive?.();
    }
  }
  function draw() {
    U.uTime.value = sim.simTime;
    U.uBaseWaterY.value = sim.baseWaterY;
    U.uWaveEnergy.value = sim.waveKineticEnergy;
    renderer.setRenderTarget(sceneRT);
    renderer.setClearColor(0x000000, 0.0);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
    renderer.setRenderTarget(shaftRT);
    renderer.setClearColor(0x000000, 0.0);
    renderer.clear(true, false, false);
    renderer.render(shaftScene, quadCamera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x04353e, 1.0);
    renderer.clear(true, false, false);
    renderer.render(compositeScene, quadCamera);
    if (xray) drawXray();
  }
  function adaptQuality(rawMs, nowMs) {
    frameTimes.push(rawMs);
    if (frameTimes.length > 90) frameTimes.shift();
    if (frameTimes.length < 90 || nowMs - lastQualityChange < 4000) return;
    const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
    let next = quality;
    if (avg > 26 && quality > 0.625) next = quality - 0.125;
    else if (avg < 18 && quality < 1) next = quality + 0.125;
    if (next !== quality) {
      quality = next;
      lastQualityChange = nowMs;
      frameTimes.length = 0;
      syncLayout();
    }
  }
  let raf = 0;
  function animate(nowMs) {
    raf = requestAnimationFrame(animate);
    const rawMs = nowMs - prevMs;
    prevMs = nowMs;
    if (paused) return;
    if (reducedMotion && wakeFrames <= 0 && sim.isSettled()) return;
    if (wakeFrames > 0) wakeFrames--;
    stepOnly(Math.min(rawMs * 0.001, 0.033) * timeScale);
    draw();
    frames++;
    if (!reducedMotion && timeScale === 1) adaptQuality(rawMs, nowMs);
    if (frames % 6 === 0) syncStirred();
  }

  // Entrance: the word lies on the tank floor and surfaces by its own buoyancy, letter by letter
  function surface() {
    sim.beginSurfacing(sim.floorY);
    arriveAt = Math.max(...sim.bodies.filter((b) => !b.disabled).map((b) => b.releaseAt)) + 0.9;
  }
  if (!reducedMotion) surface();
  else {
    // A composed still: flat water, every body resting at the line, nothing to draw until someone acts
    sim.eta.fill(0);
    sim.vel.fill(0);
    sim.zPhase.fill(0);
    sim.recomputeSlopesAndTexture();
    for (const b of sim.bodies) { b.y = sim.baseWaterY; b.vy = 0; b.omegaZ = 0; b.rotZ = 0; }
    arrived = true;
    root.classList.add('is-arrived');
    queueMicrotask(() => o.onArrive?.());
  }

  const onVisibility = () => { audio?.setSuspended(document.hidden); prevMs = performance.now(); };
  document.addEventListener('visibilitychange', onVisibility);
  const onReduced = (e) => { reducedMotion = e.matches; sim.ambientScale = reducedMotion ? 0 : 1; requestRender(); };
  reducedQuery.addEventListener('change', onReduced);

  stepOnly(0.016);
  draw();
  raf = requestAnimationFrame(animate);

  const box = new THREE.Box3();
  const api = {
    renderer, scene, camera, sim, canvas, letters, spar, uniforms: U, hullMaterial: hullMat,
    get bodies() { return sim.bodies; },
    /** Send a swell from the left (1) or the right (-1). With no argument they alternate. */
    swell,
    /** Shove a body down and let it bob back: the keyboard's way of grabbing a letter. No index: the next one. */
    dunk,
    calm,
    /** Raise (1) or lower (-1) the tide one step. */
    tide,
    /** The word goes back to the floor and surfaces again. Under reduced motion it only calms the tank. */
    replay() {
      if (reducedMotion) { calm(); return; }
      sim.calmFlumeSmoothly();
      arrived = false;
      root.classList.remove('is-arrived');
      surface();
      requestRender();
    },
    get timeScale() { return timeScale; },
    set timeScale(v) { timeScale = v; requestRender(); },
    get xray() { return xray; },
    set xray(on) { xray = !!on; xrayCanvas.style.display = xray ? 'block' : 'none'; if (xray) drawXray(); requestRender(); },
    get firstTry() { return firstTry; },
    set firstTry(on) {
      firstTry = !!on;
      sim.swellProfile = firstTry ? 'crest' : 'train';
      sim.maxTilt = firstTry ? LAYOUT.firstTryTilt : LAYOUT[portrait ? 'tall' : 'wide'].maxTilt;
    },
    get energy() { return sim.waveKineticEnergy; },
    get arrived() { return arrived; },
    get portrait() { return portrait; },
    /** A body's bounds on screen, in CSS px from the container's top left. */
    screenRect(i) {
      const b = sim.bodies[i];
      b.mesh.updateMatrixWorld(true);
      box.setFromObject(b.mesh);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let k = 0; k < 8; k++) {
        const [sx, sy] = toScreen(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z);
        x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
      }
      return { left: x0, top: y0, right: x1, bottom: y1 };
    },
    /** Hooks for checks and teaching. */
    debug: {
      THREE,
      /** Stop the loop from stepping and drawing (true) or let it run (false). */
      pause(on) { paused = !!on; prevMs = performance.now(); },
      /** Step the tank by fixed 1/fps increments for this many seconds, then draw once. Independent of frame rate. */
      advance(seconds, fps = 60, drawAtEnd = true) {
        const n = Math.max(1, Math.round(seconds * fps));
        for (let i = 0; i < n; i++) stepOnly(1 / fps);
        if (drawAtEnd) draw();
      },
      draw,
      strips: (i) => sim.stripsOf(sim.bodies[i], []),
      toScreen,
      get frames() { return frames; },
    },
    destroy() {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('keydown', onKey);
      o.swellButton?.removeEventListener('click', onClickSwell);
      o.calmButton?.removeEventListener('click', onClickCalm);
      document.removeEventListener('visibilitychange', onVisibility);
      reducedQuery.removeEventListener('change', onReduced);
      audio?.setSuspended(true);
      sceneRT.dispose();
      shaftRT.dispose();
      studio.dispose();
      renderer.dispose();
      canvas.remove();
      xrayCanvas.remove();
    },
  };
  api.firstTry = firstTry;
  return api;
}
