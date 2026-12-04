// Staging, not the technique: a procedural Ferrow 50 on its plan, so the boot screen has real work to report.
// Four pieces of real work, one per build step: bake the textures, build the cabin, plant the forest, light it
// (shader compile and the first draws). Each one blocks the main thread while it runs.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const PAPER = 0xf4f1e9, PAPER2 = 0xece8dd, INK = 0x171615, RED = 0xc8372d
const seeded = s => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)

// ---- step 1: textures, baked pixel by pixel ----------------------------------------------------------------------
function valueNoise(seed) {
  const r = seeded(seed), P = new Float32Array(256 * 256)
  for (let i = 0; i < P.length; i++) P[i] = r()
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi
    const a = P[(yi & 255) * 256 + (xi & 255)], b = P[(yi & 255) * 256 + ((xi + 1) & 255)]
    const c = P[((yi + 1) & 255) * 256 + (xi & 255)], d = P[((yi + 1) & 255) * 256 + ((xi + 1) & 255)]
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
}
function bake(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d'), img = x.createImageData(w, h)
  fn(img.data, w, h); x.putImageData(img, 0, 0)
  return { canvas: c, ctx: x }
}
export function bakeTextures() {
  const n = valueNoise(7), m = valueNoise(11)
  // the plan sheet: paper grain, a 1 m grid, every fifth line darker
  const paper = bake(1024, 1024, (d, w, h) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const g = n(x / 3, y / 3) * .6 + n(x / 19, y / 19) * .4
      let k = 244 - 7 + g * 10
      if (x % 64 === 0 || y % 64 === 0) k -= (x % 320 === 0 || y % 320 === 0) ? 26 : 12
      const i = (y * w + x) * 4; d[i] = k; d[i + 1] = k - 3; d[i + 2] = k - 11; d[i + 3] = 255
    }
  })
  // larch boards: long grain, rings stretched along the board
  const larch = bake(256, 1024, (d, w, h) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ring = Math.sin((x + m(x / 40, y / 260) * 60) * .34) * .5 + .5
      const k = 232 - ring * 16 - n(x / 2, y / 30) * 8
      const i = (y * w + x) * 4; d[i] = k; d[i + 1] = k - 6; d[i + 2] = k - 16; d[i + 3] = 255
    }
  })
  const tex = (b, rep) => { const t = new THREE.CanvasTexture(b.canvas); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; return t }
  return { paper: tex(paper, 3.75), larch: tex(larch, 1) }
}

// ---- step 2: the Ferrow 50, board by board ------------------------------------------------------------------------
export const CAM = [21, 13, 24]
const L = 9.6, W = 5.4, WALL = 2.7, RIDGE = 5.0, BASE = .35
function box(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d)
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)))
  return g
}
function solid(geos, mat, edges = true) {
  const g = mergeGeometries(geos, false); geos.forEach(x => x.dispose())
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true
  const grp = new THREE.Group(); grp.add(mesh)
  if (edges) grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 24), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: .5 })))
  return grp
}
export function buildCabin(tex) {
  const boards = [], trim = [], glass = [], dark = [], deck = []
  const gable = z => WALL + (RIDGE - WALL) * (1 - Math.abs(z) / (W / 2))
  for (let x = -L / 2 + .09, i = 0; x < L / 2 - .05; x += .18, i++) {           // the long walls, board on board
    const out = i % 2 ? .025 : 0
    for (const s of [-1, 1]) {
      const door = s > 0 && x > 1.1 && x < 2.1, win = s > 0 && ((x > -3.6 && x < -1.4) || (x > 2.9 && x < 4.0))
      if (door) { boards.push(box(.15, .32, .04, x, BASE + WALL - .16, s * (W / 2 + out))); continue }
      if (win) { boards.push(box(.15, .9, .04, x, BASE + .45, s * (W / 2 + out))); boards.push(box(.15, .55, .04, x, BASE + WALL - .275, s * (W / 2 + out))); continue }
      boards.push(box(.15, WALL, .04, x, BASE + WALL / 2, s * (W / 2 + out)))
    }
  }
  for (let z = -W / 2 + .09, i = 0; z < W / 2 - .05; z += .18, i++) {           // the back gable in boards
    const h = gable(z); boards.push(box(.04, h, .15, -L / 2 - (i % 2 ? .025 : 0), BASE + h / 2, z))
  }
  // the front gable is glass, mullions in ink-dark timber
  const gz = [-W / 2 + .05, -1.35, 0, 1.35, W / 2 - .05]
  for (const z of gz) { const h = gable(z); trim.push(box(.12, h, .12, L / 2, BASE + h / 2, z)) }
  for (const y of [BASE + .06, BASE + 2.2]) trim.push(box(.12, .1, W, L / 2, y, 0))
  for (let k = 0; k < gz.length - 1; k++) {
    const z0 = gz[k], z1 = gz[k + 1], zc = (z0 + z1) / 2, h = Math.min(gable(z0), gable(z1))
    glass.push(box(.03, h - .1, z1 - z0 - .12, L / 2 - .02, BASE + .05 + (h - .1) / 2, zc))
  }
  dark.push(box(.9, 2.2, .06, 1.6, BASE + 1.1, W / 2 + .01))                  // the door
  for (const [a, b] of [[-3.6, -1.4], [2.9, 4.0]]) glass.push(box(b - a, 1.25, .05, (a + b) / 2, BASE + 1.525, W / 2 + .01))
  // the roof, two slabs with standing seams
  const run = W / 2 + .45, rise = (RIDGE - WALL) * (run / (W / 2)), slope = Math.hypot(run, rise), ang = Math.atan2(rise, run)
  for (const s of [-1, 1]) {
    const cz = s * (run / 2), cy = BASE + RIDGE - rise / 2 + .12
    trim.push(box(L + .8, .16, slope, 0, cy, cz, s * ang, 0, 0))
    for (let x = -L / 2 - .3; x <= L / 2 + .31; x += .45) trim.push(box(.04, .06, slope, x, cy + .11 * Math.cos(ang), cz - s * .11 * Math.sin(ang), s * ang, 0, 0))
  }
  dark.push(box(.24, 1.3, .24, -2.4, BASE + RIDGE + .1, -1.0))                  // the flue
  trim.push(box(L + .2, BASE, W + .2, 0, BASE / 2, 0))                           // the plinth
  for (let z = W / 2 + .2, i = 0; i < 13; i++, z += .155) deck.push(box(6.2, .05, .14, -.6, BASE - .03, z))   // the side deck
  for (let k = 0; k < 3; k++) deck.push(box(1.4, .05, .3, 1.6, BASE - .14 - k * .1, W / 2 + 2.3 + k * .3))
  for (const x of [-3.6, -.6, 2.4]) dark.push(box(.12, BASE, .12, x, BASE / 2 - .03, W / 2 + 2.1))

  const g = new THREE.Group()
  g.add(solid(boards, new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.larch, roughness: .92 })))
  g.add(solid(trim, new THREE.MeshStandardMaterial({ color: PAPER2, roughness: .95 })))
  g.add(solid(deck, new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.larch, roughness: .9 })))
  g.add(solid(dark, new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: .7 }), false))
  const gl = solid(glass, new THREE.MeshPhysicalMaterial({ color: 0xaab8bb, roughness: .08, metalness: 0, transparent: true, opacity: .55, clearcoat: 1 }), false)
  gl.children[0].castShadow = false; g.add(gl)
  // the plan: a red dimension line along the long side, with its ticks
  const red = new THREE.MeshBasicMaterial({ color: RED })
  const dim = mergeGeometries([box(L, .005, .03, 0, .006, W / 2 + 3.4), box(.03, .005, .4, -L / 2, .006, W / 2 + 3.4), box(.03, .005, .4, L / 2, .006, W / 2 + 3.4)], false)
  g.add(new THREE.Mesh(dim, red))
  return g
}

// ---- step 3: the forest, tree by tree -----------------------------------------------------------------------------
export function buildForest(count = 96) {
  // behind the cabin and to its right as the camera sees it, so the copy on the left sits on open paper
  const r = seeded(5), trunks = [], crowns = [], f = new THREE.Vector2(-CAM[0], -CAM[2]).normalize(), side = new THREE.Vector2(-f.y, f.x)
  let made = 0, tries = 0
  while (made < count && tries++ < 6000) {
    const x = (r() * 2 - 1) * 30, z = (r() * 2 - 1) * 30, along = x * f.x + z * f.y, across = x * side.x + z * side.y
    if (Math.hypot(x, z) < 8.5 || along < 1.5 - Math.max(0, across - 6) * .9 || across < -9 - along * .25) continue
    const s = .7 + r() * .65
    const t = new THREE.CylinderGeometry(.09 * s, .13 * s, 1.5 * s, 6); t.translate(x, .75 * s, z); trunks.push(t)
    for (let k = 0; k < 3; k++) {
      const c = new THREE.ConeGeometry((1.45 - k * .33) * s, (2.3 - k * .3) * s, 9); c.rotateY(r() * 6); c.translate(x, (1.9 + k * 1.05 + (2.3 - k * .3) / 2) * s, z); crowns.push(c)
    }
    made++
  }
  const g = new THREE.Group()
  g.add(solid(trunks, new THREE.MeshStandardMaterial({ color: 0x8c857a, roughness: 1 }), false))
  g.add(solid(crowns, new THREE.MeshStandardMaterial({ color: 0xf1ede3, roughness: 1 })))
  return g
}

// ---- step 4: light it, compile every program, draw the first frames -------------------------------------------------
export function makeStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene(); scene.background = new THREE.Color(PAPER); scene.fog = new THREE.Fog(PAPER, 34, 70)
  const camera = new THREE.PerspectiveCamera(30, 1, .5, 200)
  return { renderer, scene, camera }
}
export function light(stage, tex, parts) {
  const { renderer, scene } = stage
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: tex.paper, roughness: 1 }))
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d3c6, 1.7))
  const sun = new THREE.DirectionalLight(0xfff3e2, 2.3); sun.position.set(-9, 16, 11); sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 }); sun.shadow.bias = -.0004
  scene.add(sun)
  for (const p of parts) scene.add(p)
  frame(stage, innerWidth, innerHeight)
  renderer.compile(scene, stage.camera)
  // stills for the film cards, drawn from the scene itself (Ferrow: "Stand-in from the 3D" until a film arrives)
  const stills = [[[-14, 6, 15], [0, 2, 0]], [[6, 3.2, 17], [0, 2.4, 0]], [[0.01, 30, 9], [0, 0, 0]]].map(([eye, at]) => shoot(stage, eye, at, 800, 500))
  frame(stage, innerWidth, innerHeight)
  renderer.render(scene, stage.camera)
  return stills
}
function shoot({ renderer, scene }, eye, at, w, h) {
  const cam = new THREE.PerspectiveCamera(32, w / h, .5, 200); cam.position.set(...eye); cam.lookAt(...at)
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(scene, cam)
  return renderer.domElement.toDataURL('image/jpeg', .82)
}
// frame the cabin: to the right of the copy on a wide screen, under it on a tall one
export function frame({ renderer, camera }, w, h) {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, h, false)
  const wide = w / h > 1.05
  camera.aspect = w / h
  camera.fov = wide ? 30 : 40
  if (wide) camera.position.set(...CAM); else camera.position.set(CAM[0] * 1.05, CAM[1] * 1.25, CAM[2] * 1.05)
  camera.lookAt(0, 1.7, 0)
  if (wide) camera.setViewOffset(w, h, -w * .19, -h * .05, w, h)
  else camera.setViewOffset(w, h, 0, -h * .1, w, h)
  camera.updateProjectionMatrix()
}
