// Staging, not the technique: a small Ferrow 50 at dusk in a spruce and birch forest, built in code (no model, no
// texture files). What matters for the skill is set(s, T) at the bottom: everything this scene shows is a function of
// the story position s (0 blue hour, 1 night) and the page clock T (the fire, the sparks, the smoke, the bulbs).
// Nothing reads a clock, nothing is random at draw time, nothing carries over from the frame before. That is what lets
// a film drawn offline match the live scene frame for frame.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const seeded = s => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
const clamp01 = v => Math.min(Math.max(v, 0), 1)
const ss = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const lerp = (a, b, t) => a + (b - a) * t
const col = h => new THREE.Color(h)

// the Ferrow 50, in metres: 5.6 m across the glass gable, the floor 0.45 m up, the porch 1.9 m deep
export const W = 5.6, L = 9.6, FL = 0.45, WALL = 2.45, RIDGE = 5.3, PORCH = 1.9
export const FIRE = new THREE.Vector3(W / 2 + 1.25, 0, L / 2 + PORCH + 2.0)
const FRONT = L / 2, RISE = RIDGE - WALL, PITCH = Math.atan2(RISE, W / 2)
const gableY = x => FL + WALL + RISE * (1 - Math.abs(x) / (W / 2))

// every merged part: non-indexed, a colour per vertex, no uvs (nothing here is textured)
function prep(g, c, jitter = 0, rnd = Math.random) {
  g = g.index ? g.toNonIndexed() : g
  g.deleteAttribute('uv')
  const n = g.attributes.position.count, a = new Float32Array(n * 3), base = col(c)
  const k = 1 + (jitter ? (rnd() * 2 - 1) * jitter : 0)
  for (let i = 0; i < n; i++) { a[i * 3] = base.r * k; a[i * 3 + 1] = base.g * k; a[i * 3 + 2] = base.b * k }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return g
}
function box(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d)
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)))
  return g
}
function mesh(geos, mat, shadow = true) {
  const m = new THREE.Mesh(mergeGeometries(geos, false), mat)
  m.castShadow = m.receiveShadow = shadow
  return m
}
const vc = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, ...o })
function softDot(size = 64, inner = 'rgba(255,255,255,1)') {
  const c = document.createElement('canvas'); c.width = c.height = size
  const x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, inner); g.addColorStop(.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, size, size)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

// ---- the cabin --------------------------------------------------------------------------------------------------
function buildCabin(rnd) {
  const g = new THREE.Group()
  const CHAR = 0x26231f, LARCH = 0x9a7552, BIRCHPLY = 0xc9a77c, IRON = 0x1b1a19
  const boards = [], frame = [], deck = [], warm = [], inside = [], glass = []
  // the long walls in charred boards, board on board; windows on the side the camera sees
  const winZ = [[-3.0, -1.5], [0.4, 2.0]]
  for (let z = -L / 2 + .08, i = 0; z < L / 2 - .04; z += .16, i++) {
    for (const s of [-1, 1]) {
      const x = s * (W / 2 + (i % 2 ? .022 : 0))
      const win = s > 0 && winZ.some(([a, b]) => z > a && z < b)
      if (win) { boards.push(prep(box(.04, .9, .15, x, FL + .4, z), CHAR, .08, rnd), prep(box(.04, .3, .15, x, FL + WALL - .15, z), CHAR, .08, rnd)); continue }
      boards.push(prep(box(.04, WALL + .05, .15, x, FL + WALL / 2 - .02, z), CHAR, .08, rnd))
    }
  }
  for (const [a, b] of winZ) {
    warm.push(prep(box(.02, 1.3, b - a, W / 2 + .03, FL + 1.5, (a + b) / 2), 0xffffff))
    for (const y of [FL + .84, FL + 2.16]) frame.push(prep(box(.08, .06, b - a + .1, W / 2 + .05, y, (a + b) / 2), IRON))
    for (const z of [a - .02, b + .02]) frame.push(prep(box(.08, 1.38, .06, W / 2 + .05, FL + 1.5, z), IRON))
  }
  // the back gable in boards
  for (let x = -W / 2 + .08, i = 0; x < W / 2 - .04; x += .16, i++) {
    const h = gableY(x) - FL; boards.push(prep(box(.15, h, .04, x, FL + h / 2, -L / 2 - (i % 2 ? .022 : 0)), CHAR, .08, rnd))
  }
  // the glass gable: mullions, a transom, the rakes, a larch door in the left bay
  const mx = [-W / 2 + .07, -.95, .95, W / 2 - .07]
  for (const x of mx) { const h = gableY(x) - FL - .05; frame.push(prep(box(.1, h, .12, x, FL + h / 2, FRONT), IRON)) }
  frame.push(prep(box(W, .1, .12, 0, FL + 2.3, FRONT), IRON), prep(box(W, .08, .12, 0, FL + .04, FRONT), IRON))
  const rake = Math.hypot(W / 2, RISE)
  for (const s of [-1, 1]) frame.push(prep(box(rake, .12, .14, s * W / 4, FL + WALL + RISE / 2 - .04, FRONT, 0, 0, -s * PITCH), IRON))
  inside.push(prep(box(.86, 2.2, .05, -1.6, FL + 1.12, FRONT - .02), BIRCHPLY))
  for (let k = 0; k < 3; k++) {
    const x0 = mx[k] + .05, x1 = mx[k + 1] - .05, top = Math.min(gableY(x0), gableY(x1)) - .06
    if (k === 0) { glass.push(new THREE.PlaneGeometry(x1 - x0, top - (FL + 2.35)).translate((x0 + x1) / 2, (top + FL + 2.35) / 2, FRONT)); continue }
    glass.push(new THREE.PlaneGeometry(x1 - x0, top - FL - .1).translate((x0 + x1) / 2, (top + FL + .1) / 2, FRONT))
  }
  // inside, seen through the glass: a larch floor, the vault in larch, a back wall, a sofa, a table, the stove
  inside.push(prep(box(W - .1, .04, L - .1, 0, FL - .02, 0), BIRCHPLY))
  for (const s of [-1, 1]) inside.push(prep(box(rake, .03, L - .2, s * W / 4, FL + WALL + RISE / 2 - .2, 0, 0, 0, -s * PITCH), BIRCHPLY))
  for (let x = -W / 2 + .1; x < W / 2 - .05; x += .2) { const h = gableY(x + .1) - FL - .28; inside.push(prep(box(.2, h, .06, x + .1, FL + h / 2, FRONT - 4.4), 0xd8cbb4)) }
  inside.push(prep(box(2.2, .45, .9, .4, FL + .25, FRONT - 3.4), 0x8f4a32), prep(box(2.2, .5, .2, .4, FL + .55, FRONT - 3.85), 0x8f4a32))
  inside.push(prep(box(1.6, .05, .85, -1.1, FL + .74, FRONT - 1.7), 0x6e4f35))
  for (const [x, z] of [[-1.7, -1.4], [-.5, -1.4], [-1.7, -2.0], [-.5, -2.0]]) inside.push(prep(box(.05, .72, .05, x, FL + .36, FRONT + z), 0x3a2c22))
  inside.push(prep(box(.55, .9, .5, 2.2, FL + .45, FRONT - 3.9), IRON), prep(new THREE.CylinderGeometry(.08, .08, gableY(2.2) - FL - 1.25, 8).translate(2.2, (gableY(2.2) + FL + .65) / 2, FRONT - 3.9), IRON))
  inside.push(prep(box(.04, .9, .04, .3, FL + 3.05, FRONT - 1.6), IRON))
  // the roof: two slabs with standing seams, out over the porch
  const z0 = -L / 2 - .35, z1 = FRONT + PORCH + .15, over = .45, run = W / 2 + over, drop = RISE * run / (W / 2), slope = Math.hypot(run, drop)
  for (const s of [-1, 1]) {
    const n = new THREE.Vector2(s * Math.sin(PITCH), Math.cos(PITCH))
    const cx = s * run / 2 + n.x * .1, cy = FL + RIDGE - drop / 2 + n.y * .1
    frame.push(prep(box(slope, .18, z1 - z0, cx, cy, (z0 + z1) / 2, 0, 0, -s * PITCH), 0x1f1e1c))
    for (let z = z0 + .2; z < z1; z += .5) frame.push(prep(box(slope, .05, .035, cx + n.x * .11, cy + n.y * .11, z, 0, 0, -s * PITCH), 0x2b2a27))
  }
  frame.push(prep(new THREE.CylinderGeometry(.13, .13, 1.7, 10).translate(-1.15, FL + RIDGE + .05, -1.4), IRON), prep(box(.38, .06, .38, -1.15, FL + RIDGE + .92, -1.4), IRON))
  // porch: larch deck, two posts, steps, a plinth under it all
  for (let z = FRONT + .07; z < FRONT + PORCH; z += .14) deck.push(prep(box(W + .1, .05, .12, 0, FL - .03, z), LARCH, .07, rnd))
  for (const x of [-W / 2 + .1, W / 2 - .1]) frame.push(prep(box(.14, gableY(x) - FL - .15, .14, x, FL + (gableY(x) - FL - .15) / 2, FRONT + PORCH - .1), IRON))
  for (let k = 0; k < 2; k++) deck.push(prep(box(1.8, .06, .32, .5, FL - .2 - k * .17, FRONT + PORCH + .16 + k * .3), LARCH, .05, rnd))
  frame.push(prep(box(W - .2, FL, L + PORCH - .2, 0, FL / 2 - .04, PORCH / 2), 0x151413))

  g.add(mesh(boards, vc({ roughness: .9 })), mesh(frame, vc({ roughness: .62, metalness: .25 })), mesh(deck, vc({ roughness: .82 })))
  g.add(mesh(inside, vc({ roughness: .75 }), false))
  const winMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x000000, emissive: 0xffb36a, emissiveIntensity: 1 })
  g.add(mesh(warm, winMat, false))
  const gl = new THREE.Mesh(mergeGeometries(glass, false), new THREE.MeshPhysicalMaterial({ color: 0x8fa3ad, roughness: .06, metalness: 0, transparent: true, opacity: .16, depthWrite: false }))
  g.add(gl)
  // the pendant, a small bright shade under the vault
  const pend = new THREE.Mesh(new THREE.SphereGeometry(.16, 16, 10), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffc27a, emissiveIntensity: 3 }))
  pend.position.set(.3, FL + 2.55, FRONT - 1.6); g.add(pend)
  return { g, winMat, pend }
}

// ---- the fire bowl: iron on three legs, logs, a flame, sparks ----------------------------------------------------
function buildFire() {
  const g = new THREE.Group(); g.position.copy(FIRE)
  const prof = [[0, .26], [.12, .27], [.32, .34], [.44, .48], [.46, .52], [.43, .5], [.3, .38], [0, .33]].map(([x, y]) => new THREE.Vector2(x, y))
  const iron = new THREE.MeshStandardMaterial({ color: 0x1d1b19, roughness: .55, metalness: .6 })
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), iron); bowl.castShadow = true; g.add(bowl)
  for (let k = 0; k < 3; k++) { const a = k * 2.094, leg = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .3, 6), iron); leg.position.set(Math.cos(a) * .26, .14, Math.sin(a) * .26); g.add(leg) }
  const wood = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: .9 })
  for (let k = 0; k < 3; k++) { const log = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, .6, 7), wood); log.position.y = .44; log.rotation.set(Math.PI / 2 - .25, k * 1.05, 0); g.add(log) }
  const flameMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOn: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uT, uOn; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec2 p = vUv; float y = p.y;
        float w = n(vec2(p.x * 4.0, y * 3.0 - uT * 2.6)) * .55 + n(vec2(p.x * 9.0, y * 6.0 - uT * 4.1)) * .3;
        float x = abs(p.x - .5 + (w - .4) * .22 * y) * 2.0;
        float body = smoothstep(1.0, .15, x / max(1.0 - y * 1.05, .02)) * smoothstep(1.0, .55, y + w * .35) * smoothstep(0.0, .08, y);
        vec3 c = mix(vec3(1.0, .28, .04), vec3(1.0, .78, .38), smoothstep(.25, .9, body));
        gl_FragColor = vec4(c * body * 1.6 * uOn, 1.0);
      }`,
  })
  const flame = new THREE.Group()
  for (let k = 0; k < 3; k++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(.62, .95), flameMat); q.rotation.y = k * Math.PI / 3; q.position.y = .82; q.renderOrder = 3; flame.add(q) }
  g.add(flame)
  const N = 26, seed = new Float32Array(N), pos = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) seed[i] = i / N
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOn: { value: 0 }, uScale: { value: 300 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uT, uScale; attribute float seed; varying float vA;
      float h(float x){ return fract(sin(x * 91.7 + 7.1) * 43758.5453); }
      void main(){
        float life = fract(uT * (.32 + .3 * h(seed)) + h(seed + 3.0));
        vec3 p = vec3(sin(uT * 1.7 + seed * 40.0) * .12 * life + (h(seed + 5.0) - .5) * .25, .7 + life * (1.3 + h(seed + 9.0)), (h(seed + 11.0) - .5) * .25 + cos(uT * 1.3 + seed * 30.0) * .1 * life);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        vA = (1.0 - life) * (life > .02 ? 1.0 : 0.0); gl_PointSize = uScale * (.018 + .02 * (1.0 - life)) / -mv.z;
      }`,
    fragmentShader: 'uniform float uOn; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1.0, .55, .18) * smoothstep(.5, 0.0, d) * vA * uOn * 1.4, 1.0); }',
  })
  const sparks = new THREE.Points(sg, sparkMat); sparks.frustumCulled = false; g.add(sparks)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xff8a3a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
  glow.scale.set(2.4, 2.4, 1); glow.position.y = .8; g.add(glow)
  const light = new THREE.PointLight(0xff8a3a, 0, 0, 2); light.position.set(0, .9, 0); g.add(light)
  return { g, flameMat, sparkMat, glow, light }
}

// ---- trees: instanced spruces and birches, placed once from a seed ----------------------------------------------
function spruceGeo(rnd) {
  const parts = [prep(new THREE.CylinderGeometry(.018, .03, .3, 6).translate(0, .15, 0), 0x2e2620)]
  for (let k = 0; k < 14; k++) {
    const r = (.2 * Math.pow(1 - k / 14.5, 1.1) + .015) * (k % 2 ? .86 : 1), h = .15
    const c = new THREE.ConeGeometry(r, h, 11, 1, true); c.rotateY(rnd() * 3); c.translate((rnd() - .5) * .01, .12 + k * .062, (rnd() - .5) * .01)
    parts.push(prep(c, k % 3 ? 0x1c2a23 : 0x24352b, .16, rnd))
  }
  return mergeGeometries(parts, false)
}
function birchGeo(rnd) {
  const t = new THREE.CylinderGeometry(.011, .017, 1, 7, 14).translate(0, .5, 0)
  const parts = [], nt = prep(t, 0xd8d4c8), p = nt.attributes.position, c = nt.attributes.color
  for (let i = 0; i < p.count; i++) {   // dark marks across the bark
    const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.sin(Math.floor(y * 38) * 12.9 + Math.floor(a * 1.4) * 4.1) * 43758.5
    if (r - Math.floor(r) > .74) c.setXYZ(i, .05, .045, .04)
  }
  parts.push(nt)
  for (let k = 0; k < 8; k++) {   // a birch in late October: thin branches up and out, a few leaves left on them
    const y = .55 + k * .05, a = k * 2.4 + rnd(), len = .1 + rnd() * .08 * (1 - k / 10)
    const br = new THREE.CylinderGeometry(.0018, .004, len, 4).translate(0, len / 2, 0)
    br.rotateZ(-(.55 + rnd() * .35)); br.rotateY(a); br.translate(0, y, 0)
    parts.push(prep(br, 0x3a3631))
    for (let j = 0; j < 3; j++) {
      const u = .45 + j * .25, tip = new THREE.Vector3(0, len * u, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), -(.7)).applyAxisAngle(new THREE.Vector3(0, 1, 0), a)
      const lf = new THREE.IcosahedronGeometry(.012 + rnd() * .01, 0); lf.scale(1, .6, 1).translate(tip.x, y + tip.y, tip.z)
      parts.push(prep(lf, j % 2 ? 0x6b7037 : 0x8a8a3e, .2, rnd))
    }
  }
  return mergeGeometries(parts, false)
}
function buildTrees(rnd, avoid) {
  const g = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0)
  const spr = [], bir = []
  // a few by hand for the frame: a tall spruce left of the cabin, birches at the left edge, spruces behind
  spr.push([-6.5, -3.5, 14], [-4.2, -9, 12], [3.5, -9.5, 15], [7.5, -4.5, 13], [-9, 3, 11], [12.5, 5.5, 10.5])
  bir.push([-5.4, 6.5, 11], [-7.8, 9.8, 12], [-3.4, 12.5, 10], [-11, 12.5, 12.5], [-6.2, 14.8, 11.5])
  for (let i = 0; i < 420 && spr.length < 150; i++) {
    const a = rnd() * Math.PI * 2, r = 9 + Math.pow(rnd(), .7) * 52, x = Math.cos(a) * r, z = Math.sin(a) * r
    if (avoid(x, z)) continue
    if (rnd() < .24) bir.push([x, z, 8 + rnd() * 5]); else spr.push([x, z, 8 + rnd() * 8])
  }
  const make = (geo, list, wide) => {
    const im = new THREE.InstancedMesh(geo, vc({ roughness: .9 }), list.length)
    list.forEach(([x, z, h], i) => { q.setFromAxisAngle(Y, rnd() * 6.28); const w = h * (wide + rnd() * .25); m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(w, h, w)); im.setMatrixAt(i, m) })
    im.castShadow = true; im.receiveShadow = true; return im
  }
  g.add(make(spruceGeo(rnd), spr, .72), make(birchGeo(rnd), bir, .9))
  return g
}

// ---- ground: moss, needles, a path from the steps, a few rocks --------------------------------------------------
const PATH = [[.5, FRONT + PORCH + .8], [2.6, 9.6], [5.6, 13.2], [8.8, 16.6], [12.5, 21], [17, 27]]
function pathDist(x, z) {
  let d = 1e9
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], vx = bx - ax, vz = bz - az
    const t = clamp01(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)), px = ax + vx * t - x, pz = az + vz * t - z
    d = Math.min(d, Math.hypot(px, pz))
  }
  return d
}
function buildGround(rnd) {
  const P = new Float32Array(256 * 256); for (let i = 0; i < P.length; i++) P[i] = rnd()
  const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
    const at = (a, b) => P[((b & 255) << 8) | (a & 255)]
    return lerp(lerp(at(xi, yi), at(xi + 1, yi), u), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), u), v) }
  const geo = new THREE.PlaneGeometry(170, 170, 190, 190); geo.rotateX(-Math.PI / 2)
  const p = geo.attributes.position, c = new Float32Array(p.count * 3)
  const moss = col(0x2f4426), moss2 = col(0x4d5c2e), needles = col(0x4a3b2b), dirt = col(0x7a6650), clear = col(0x56583a), out = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z - 1)
    const n1 = noise(x * .35 + 40, z * .35 + 40), n2 = noise(x * 1.6, z * 1.6), pd = pathDist(x, z)
    out.copy(moss).lerp(moss2, ss(.35, .75, n1)).lerp(needles, ss(.55, .9, noise(x * .12 + 9, z * .12)) * .8)
    out.lerp(clear, ss(9, 4, r) * .3).lerp(dirt, ss(.8, .35, pd + (n2 - .5) * .3) * .9)
    out.lerp(col(0x2a2622), ss(1.1, .4, Math.hypot(x - FIRE.x, z - FIRE.z)) * .7)
    const k = .78 + n2 * .4; c[i * 3] = out.r * k; c[i * 3 + 1] = out.g * k; c[i * 3 + 2] = out.b * k
    p.setY(i, (n1 - .5) * .5 * ss(8, 16, r) - ss(.9, .2, pd) * .03)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals()
  const ground = new THREE.Mesh(geo, vc({ roughness: 1 })); ground.receiveShadow = true
  const g = new THREE.Group(); g.add(ground)
  const rocks = []
  for (const [x, z, s] of [[-3.6, 9.2, .55], [6.8, 11.2, .4], [-1.2, 14.5, .8], [10.6, 13.6, .5], [4.4, 18.5, .35], [-6.5, 12.6, .6]]) {
    const r = new THREE.DodecahedronGeometry(s, 0); r.scale(1.3, .55, 1).rotateY(rnd() * 3).translate(x, s * .2, z); rocks.push(prep(r, 0x60645c, .1, rnd))
  }
  g.add(mesh(rocks, vc({ roughness: .95, flatShading: true })))
  return g
}

// ---- sky: blue hour to night, the last of the sun low in the west, stars ----------------------------------------
function buildSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uStars: { value: 0 }, uT: { value: 0 } },
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      uniform vec3 uZen, uHor, uGlow; uniform float uStars, uT; varying vec3 vDir;
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir); float up = max(d.y, 0.0);
        vec3 c = mix(uHor, uZen, pow(up, .5));
        float west = pow(max(dot(normalize(vec2(-.9, -.35)), normalize(d.xz)), 0.0), 2.5);
        c += uGlow * west * exp(-up * 7.0);
        vec3 g = d * 150.0, cell = floor(g), f = fract(g) - .5; float r = h3(cell);
        float star = step(.9972, r) * smoothstep(.18, .02, length(f)) * smoothstep(.06, .3, up) * (.65 + .35 * sin(uT * (1.5 + r * 4.0) + r * 60.0));
        c += vec3(.9, .93, 1.0) * star * uStars * 1.6;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat); sky.renderOrder = -1; sky.frustumCulled = false
  return { sky, mat }
}

// ---- the whole scene, and the one function that sets it ---------------------------------------------------------
export function buildScene() {
  const rnd = seeded(50)
  const scene = new THREE.Scene()
  const { g: cabin, winMat, pend } = buildCabin(rnd)
  const fire = buildFire()
  const camLane = (x, z) => x > 1.2 && z > 7 && Math.abs((z - 7) - (x - 1.2) * 1.15) < 7.5 && z < 30
  const avoid = (x, z) => (x > -6 && x < 7.5 && z > -7.5 && z < 12) || camLane(x, z)
  const trees = buildTrees(rnd, avoid)
  const ground = buildGround(rnd)
  const { sky, mat: skyMat } = buildSky()
  scene.add(sky, ground, cabin, fire.g, trees)
  scene.fog = new THREE.Fog(0x6f7f92, 14, 95)

  const hemi = new THREE.HemisphereLight(0xa9bbd6, 0x3b3a2c, 1.6)
  const moon = new THREE.DirectionalLight(0xc3d0e8, 1)
  moon.position.set(-22, 30, 8); moon.target.position.set(1, 0, 3)
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048)
  Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 5, far: 80 }); moon.shadow.camera.updateProjectionMatrix()
  moon.shadow.bias = -.0004; moon.shadow.normalBias = .03; moon.shadow.radius = 3
  const room = new THREE.PointLight(0xffb066, 0, 0, 2); room.position.set(.3, FL + 2.3, FRONT - 1.9)
  const spill = new THREE.PointLight(0xffbe7a, 0, 0, 2); spill.position.set(0, FL + 1.7, FRONT + .8)
  scene.add(hemi, moon, moon.target, room, spill)

  // the festoon across the porch: thirteen bulbs on a sag, each with a halo
  const NB = 13, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), NB)
  const halos = [], hm = new THREE.SpriteMaterial({ map: softDot(), color: 0xffc98e, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })
  const m4 = new THREE.Matrix4()
  for (let i = 0; i < NB; i++) {
    const u = (i + 1) / (NB + 1), x = -W / 2 + .1 + (W - .2) * u, y = FL + 2.42 - .22 * 4 * u * (1 - u), z = FRONT + PORCH - .12
    m4.makeTranslation(x, y, z); bulbs.setMatrixAt(i, m4); bulbs.setColorAt(i, new THREE.Color(0))
    const h = new THREE.Sprite(hm.clone()); h.position.set(x, y, z); h.scale.set(.42, .42, 1); halos.push(h); scene.add(h)
  }
  const string = new THREE.PointLight(0xffc98e, 0, 0, 2); string.position.set(0, FL + 2.2, FRONT + PORCH)
  scene.add(bulbs, string)

  // smoke from the flue: seven soft puffs on a loop of the clock
  const smokeMat = new THREE.SpriteMaterial({ map: softDot(64, 'rgba(255,255,255,.9)'), color: 0x9aa3ad, depthWrite: false, transparent: true, opacity: 0 })
  const puffs = Array.from({ length: 7 }, () => { const p = new THREE.Sprite(smokeMat.clone()); scene.add(p); return p })
  const FLUE = new THREE.Vector3(-1.15, FL + RIDGE + 1, -1.4), smokeCol = col(0x9aa3ad)

  const C = {
    zen: [col(0x34486b), col(0x0b1020)], hor: [col(0x9aaabb), col(0x252f3e)], glow: [col(0x6e4a3a), col(0x000000)],
    fog: [col(0x77879a), col(0x1b222d)], hemiSky: [col(0xa9bbd6), col(0x31405e)], hemiGnd: [col(0x3b3a2c), col(0x12110e)],
  }
  const tmp = new THREE.Color(), bc = new THREE.Color()
  const fl = (T, k) => .82 + .18 * Math.sin(T * 9.1 + k) * Math.sin(T * 5.3 + 2 * k) + .06 * Math.sin(T * 23 + k)   // Ferrow's flicker, main.js lightAt

  /** Set everything from the story position s and the page clock T. Returns the exposure for this view. */
  function set(s, T) {
    const night = ss(.04, .95, s), lamps = .55 + .45 * ss(0, .45, s), burn = ss(.22, .34, s), lit = ss(.38, .52, s), stars = ss(.55, .95, s)
    const k = (pair) => tmp.copy(pair[0]).lerp(pair[1], night)
    skyMat.uniforms.uZen.value.copy(k(C.zen)); skyMat.uniforms.uHor.value.copy(k(C.hor)); skyMat.uniforms.uGlow.value.copy(k(C.glow))
    skyMat.uniforms.uStars.value = stars; skyMat.uniforms.uT.value = T
    scene.fog.color.copy(k(C.fog)); scene.fog.near = lerp(16, 6, night); scene.fog.far = lerp(100, 58, night)
    hemi.color.copy(k(C.hemiSky)); hemi.groundColor.copy(k(C.hemiGnd)); hemi.intensity = lerp(1.7, .55, night)
    moon.intensity = lerp(1.1, .32, night)
    room.intensity = 55 * lamps; spill.intensity = 9 * lamps
    winMat.emissiveIntensity = 1.6 * lamps; pend.material.emissiveIntensity = 3.5 * lamps
    fire.flameMat.uniforms.uT.value = T; fire.flameMat.uniforms.uOn.value = burn
    fire.sparkMat.uniforms.uT.value = T; fire.sparkMat.uniforms.uOn.value = burn
    fire.light.intensity = 18 * burn * fl(T, 4)
    fire.glow.material.opacity = .55 * burn * (.85 + .15 * fl(T, 2)); fire.flameMat.visible = burn > .001
    string.intensity = 5 * lit
    for (let i = 0; i < NB; i++) {
      const on = lit * (.92 + .08 * Math.sin(T * 7.3 + i * 1.7))
      bulbs.setColorAt(i, bc.setRGB(1, .78, .5).multiplyScalar(on * 2.2)); halos[i].material.opacity = .55 * on
    }
    bulbs.instanceColor.needsUpdate = true
    puffs.forEach((p, i) => {
      const life = (T * .085 + i / puffs.length) % 1
      p.position.set(FLUE.x + life * 1.6 + Math.sin(T * .4 + i) * .15, FLUE.y + life * 4.6, FLUE.z + life * .5)
      const sc = .5 + life * 2.6; p.scale.set(sc, sc, 1)
      p.material.opacity = Math.sin(Math.PI * life) * lerp(.2, .1, night)
      p.material.color.copy(smokeCol).multiplyScalar(lerp(1, .22, night))   // a sprite is unlit: dim it with the sky
    })
    return lerp(1.08, 1.4, night)
  }

  return { scene, set, sizes: { W, L, FL, FRONT, PORCH, FIRE } }
}
