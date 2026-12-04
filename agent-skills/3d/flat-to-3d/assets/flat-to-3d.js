// From Flat to 3D: three orthographic drawings stand in a corner, each pushes a front into the room, and the model
// exists only where all three fronts have passed. Then a sweep turns the ink model into its real materials.
//
// The whole mechanism is one test, in every shader that draws the model:
//   d = distance of the fragment in front of each drawing (three dot products)
//   discard if any d is past its front
// so the visible model is the intersection of three half-spaces, a box growing out of the corner where the drawings
// meet. The same three numbers clip the ink lines and the shadow pass, draw the red cut line on the model and the red
// outline on the paper, and stop the projector lines. Park a front at a cut height and the same test draws a plan or
// a section, so the drawings are renders of the model and cannot disagree with it.
//
// Three.js r180 (works from r155). No post-processing, no stencil, no second copy of the model.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const V3 = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(...a));
const hexSRGB = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(...c.clone().convertLinearToSRGB().toArray()); };
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
export const ss = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const OPEN = 1e4;

// GLSL shared by every patched shader. vFtP is the fragment's world position.
const COMMON = /* glsl */`
uniform vec3 uFtCorner; uniform mat3 uFtAxes; uniform vec3 uFtFront;
uniform vec3 uFtSwN; uniform float uFtSweep, uFtSweepOn, uFtFrontOn, uFtDraw, uFtCutBlack, uFtProbe, uFtSkin;
uniform vec3 uFtPaper, uFtInk, uFtRed, uFtSun;
varying vec3 vFtP;
// how far p stands in front of each drawing (plan, elevation, section)
vec3 ftDist(vec3 p) { return (p - uFtCorner) * uFtAxes; }
// true until all three fronts have passed p
bool ftOutside(vec3 p) { return any(greaterThan(ftDist(p), uFtFront)); }
// a hairline every unit of x, about a pixel wide, faded once the lines crowd closer than a few pixels
float ftLines(float x) { float w = fwidth(x); float g = abs(fract(x - 0.5) - 0.5) / max(w, 1e-5); return (1.0 - min(g, 1.0)) * smoothstep(0.45, 0.12, w); }
`;

/**
 * The three sheets of a sheet folded into a corner, ready for flatTo3D: the plan A x B on the floor (y = 0, x 0 to A,
 * z 0 to B), the front elevation A x H on the back wall (z = 0), and the long section B x H on the right wall (x = A,
 * Ferrow's layout, camera from the front left) or on the left wall (x = 0, camera from the front right).
 * Any other wall: origin is the sheet's bottom-left corner as seen from inside the room, u its right, v its up.
 */
export function cornerSheet({ A, B, H, section = 'right', names = ['plan', 'elevation', 'section'] }) {
  return [
    { name: names[0], origin: [0, 0, B], u: [1, 0, 0], v: [0, 0, -1], size: [A, B] },
    { name: names[1], origin: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], size: [A, H] },
    section === 'left'
      ? { name: names[2], origin: [0, 0, B], u: [0, 0, -1], v: [0, 1, 0], size: [B, H] }
      : { name: names[2], origin: [A, 0, 0], u: [0, 0, 1], v: [0, 1, 0], size: [B, H] },
  ];
}

/**
 * drawings: three { name, origin, u, v, size: [w, h] } (cornerSheet makes them). origin is the drawing's bottom-left corner as seen from the
 * room, u its right, v its up (unit vectors), size in metres. Each drawing's normal (u x v) points into the room.
 * Order them plan, elevation, section (any order works, the names are only for labels).
 * reach: how far each front travels, in metres, so the model is whole when the projection ends.
 * sweep: { normal, range: [from, to] }, the material sweep's plane, as an offset along the normal.
 * skin: a little more than the thinnest wall (Ferrow: 0.4 m for 0.3 m walls). In metres, like everything but the pens.
 */
export function flatTo3D({ drawings, reach, sweep = {}, colors = {}, skin }) {
  const D = drawings.map((d) => {
    const o = V3(d.origin), u = V3(d.u).normalize(), v = V3(d.v).normalize(), n = new THREE.Vector3().crossVectors(u, v).normalize();
    const [w, h] = d.size, center = o.clone().addScaledVector(u, w / 2).addScaledVector(v, h / 2);
    return { name: d.name, o, u, v, n, w, h, center };
  });
  // the corner: the one point on all three drawing planes
  const M = new THREE.Matrix3().set(D[0].n.x, D[0].n.y, D[0].n.z, D[1].n.x, D[1].n.y, D[1].n.z, D[2].n.x, D[2].n.y, D[2].n.z);
  const rhs = new THREE.Vector3(D[0].n.dot(D[0].o), D[1].n.dot(D[1].o), D[2].n.dot(D[2].o));
  const corner = rhs.applyMatrix3(M.clone().invert());
  // GLSL mat3 columns are the three normals, so (p - corner) * axes = the three distances
  const axes = new THREE.Matrix3().set(D[0].n.x, D[1].n.x, D[2].n.x, D[0].n.y, D[1].n.y, D[2].n.y, D[0].n.z, D[1].n.z, D[2].n.z);
  const R = new THREE.Vector3(...reach);
  const swN = V3(sweep.normal || [0.62, 0.2, -0.76]).normalize();
  const swRange = sweep.range || [-10, 10];

  const uniforms = {
    uFtCorner: { value: corner }, uFtAxes: { value: axes }, uFtFront: { value: new THREE.Vector3(-1, -1, -1) },
    uFtSwN: { value: swN }, uFtSweep: { value: -OPEN }, uFtSweepOn: { value: 0 }, uFtFrontOn: { value: 0 },
    uFtDraw: { value: 0 }, uFtCutBlack: { value: 0 }, uFtProbe: { value: 0 }, uFtSkin: { value: skin ?? colors.skin ?? 0.4 },
    uFtPaper: { value: hexSRGB(colors.paper || '#f4f1e9') }, uFtInk: { value: hexSRGB(colors.ink || '#171615') },
    uFtRed: { value: hexSRGB(colors.red || '#c8372d') }, uFtSun: { value: V3(colors.sun || [-0.8, 0.5, 0.3]).normalize() },
  };
  const state = { projection: 0, material: 0, travelled: [0, 0, 0], sweep: -OPEN };

  const dist = (p) => { const q = V3(p).sub(corner); return D.map((d) => q.dot(d.n)); };
  // the cut for drawing i through a point (a renderDrawing cut): the plan's cut height, or where the section cuts,
  // measured from that drawing's own wall, whichever wall it stands on
  const cutAt = (i, p) => dist(p)[i];
  // the projection's f at which the first fragment of a model in this box can show. Ferrow's cabin: 0.2. Over about
  // 0.25 the fronts travel a long way through empty room first: move the model toward the corner.
  const appearsAt = (box) => {
    const near = [Infinity, Infinity, Infinity];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) dist([x, y, z]).forEach((d, i) => { near[i] = Math.min(near[i], d); });
    return Math.max(0, near[0] / R.x, near[1] / R.y, near[2] / R.z);
  };
  const inside = (p, front = state.travelled) => dist(p).every((d, i) => d <= front[i]);

  /* ---------- the model's solids ---------- */
  // opts.shell: a cut through it shows a filled section (poché). Furniture and glass are hollow outlines.
  // opts.hair: GLSL body of float ftHair(vec3 p, vec3 n), the drawing's own hairlines on this surface (board joints,
  //   seams). The same line of code draws them in the ink stage, in the three drawings and as joints in the material.
  // opts.albedo: GLSL statements run after <color_fragment>, to give the lit stage its look (p = vFtP, n = vFtN).
  // opts.surface: GLSL statements run after <metalnessmap_fragment>, free to change roughnessFactor and metalnessFactor.
  // opts.inkAlpha: how see-through the surface is in the ink stage (glass).
  function patchSolid(material, opts = {}) {
    const prev = material.onBeforeCompile?.bind(material);
    material.side = THREE.DoubleSide;           // a cut shows the far faces from inside: that is the poché
    material.shadowSide = THREE.BackSide;       // closed solids: only the far faces in the shadow map, no acne on the lit ones
    material.defines = { ...(material.defines || {}), FT_SHELL: opts.shell === false ? 0 : 1 };
    const key = `ft|${opts.shell === false ? 0 : 1}|${opts.key || ''}|${opts.hair || ''}|${opts.albedo || ''}|${opts.surface || ''}`;
    material.customProgramCacheKey = () => key;   // every variant gets its own program, not the first one's
    material.onBeforeCompile = (s, r) => {
      prev?.(s, r);
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vFtP; varying vec3 vFtN;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 ftW = vec4(transformed, 1.0); vec3 ftN = objectNormal;
            #ifdef USE_INSTANCING
            ftW = instanceMatrix * ftW; ftN = mat3(instanceMatrix) * ftN;
            #endif
            vFtP = (modelMatrix * ftW).xyz; vFtN = normalize(mat3(modelMatrix) * ftN); }`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
${COMMON}
varying vec3 vFtN;
float ftHair(vec3 p, vec3 n) {
  ${opts.hair || 'return 0.0;'}
}
float ftM = 0.0, ftSw = 0.0;`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  if (ftOutside(vFtP)) discard;                          // THE TEST: drawn only where all three fronts have passed
  ftSw = dot(uFtSwN, vFtP) - uFtSweep; ftM = step(ftSw, 0.0);   // 1 behind the material sweep`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 p = vFtP, n = normalize(vFtN);
  ${opts.albedo || ''}
  }`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
  { vec3 p = vFtP, n = normalize(vFtN);
  ${opts.surface || ''}
  }`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
{
  vec3 n = normalize(vFtN);
  float hair = clamp(ftHair(vFtP, n), 0.0, 1.0);
  // the ink stage: paper white with a faint shade and the drawing's hairlines, after tone mapping so the white is exact
  float shade = 0.9 + 0.1 * dot(n, uFtSun);
  vec3 c = mix(mix(uFtPaper * shade, uFtInk, hair), gl_FragColor.rgb, ftM);
  float a = mix(${(opts.inkAlpha ?? 1).toFixed(3)}, gl_FragColor.a, ftM);
  float px = fwidth(ftSw);
  c = mix(c, uFtRed, uFtSweepOn * (1.0 - smoothstep(px * 0.9, px * 2.4, abs(ftSw))));   // the sweep's red line
  vec3 d = ftDist(vFtP), toFront = uFtFront - d;
  bool cutOn = any(lessThan(uFtFront, vec3(1000.0)));
  if (!gl_FrontFacing && cutOn) {
    #if FT_SHELL == 1
    // A cut solid shows its far faces from inside, filled. A far face that lies along the front that cut it, within
    // a wall's thickness, is the other skin of a wall sliced lengthwise: show it as the wall, not as a filled slab.
    vec3 an = abs(n * uFtAxes);
    float sk = 0.0;
    for (int i = 0; i < 3; i++) sk = max(sk, step(0.9, an[i]) * (1.0 - smoothstep(uFtSkin, uFtSkin * 1.3, toFront[i])));
    // while the fronts move, a warm grey: black turned every cut rafter into a flickering bar (the first try)
    vec3 poche = mix(uFtInk, uFtPaper * 0.86, uFtFrontOn * (1.0 - uFtCutBlack));
    c = mix(poche, c, sk);
    #else
    c = mix(uFtPaper, c, ftM);
    #endif
    a = 1.0;
  }
  float dF = min(min(toFront.x, toFront.y), toFront.z), pf = fwidth(dF);
  c = mix(c, uFtRed, uFtFrontOn * (1.0 - smoothstep(pf * 0.9, pf * 2.2, dF)));             // the red line where a front cuts
  gl_FragColor = vec4(c, a);
  if (uFtDraw > 0.5) gl_FragColor = vec4(vec3(gl_FrontFacing ? 1.0 - hair : float(1 - FT_SHELL)), 1.0);   // ink values for the drawings
  if (uFtProbe > 0.5) gl_FragColor = vec4(vFtP, 1.0);   // checks read world positions back
}`);
    };
    material.needsUpdate = true;
    return material;
  }

  // The same test for the shadow pass, or the whole model casts its shadow before it exists.
  function depthMaterial() {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFtP;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvFtP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (ftOutside(vFtP)) discard;');
    };
    m.customProgramCacheKey = () => 'ft-depth';
    return m;
  }

  /* ---------- ink lines: clipped by the same box, gone once the material has passed ---------- */
  // ghost: draw only what the fronts have NOT all reached yet (the X-ray's view of the hidden model)
  function patchLines(material, { ghost = false } = {}) {
    const g = { value: ghost ? 1 : 0 };
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms, { uFtGhost: g });
      s.vertexShader = s.vertexShader.replace('void main() {', `varying vec3 vFtP;
void main() {
  vFtP = (modelMatrix * vec4(position.y < 0.5 ? instanceStart : instanceEnd, 1.0)).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('void main() {', `${COMMON}
uniform float uFtGhost;
void main() {
  if (ftOutside(vFtP) != (uFtGhost > 0.5)) discard;
  if (uFtGhost < 0.5 && dot(uFtSwN, vFtP) < uFtSweep) discard;`);
    };
    material.customProgramCacheKey = () => 'ft-lines';
    material.userData.ftGhost = g;
    return material;
  }
  // segments: Float32Array of pairs of points (x0 y0 z0 x1 y1 z1 ...)
  function inkLines(segments, { color = colors.ink || '#171615', width = 1, ghost = false, opacity = 1 } = {}) {
    const geo = new LineSegmentsGeometry(); geo.setPositions(segments);
    const mat = patchLines(new LineMaterial({ color: new THREE.Color(color), linewidth: width, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }), { ghost });
    const l = new LineSegments2(geo, mat); l.frustumCulled = false;
    return l;
  }

  /* ---------- the three fronts, drawn as faint red planes with a red edge ---------- */
  const red = new THREE.Color(colors.red || '#c8372d');
  const frontMat = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uFill: { value: 0.035 }, uSize: { value: new THREE.Vector2(1, 1) }, uC: { value: red } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 v; uniform float uA, uFill; uniform vec2 uSize; uniform vec3 uC;
      void main(){ vec2 d = min(v, 1.0 - v) * uSize; float e = min(d.x, d.y); float w = fwidth(e) * 1.4;
        float ln = 1.0 - smoothstep(w * 0.5, w * 1.5, e); gl_FragColor = vec4(uC, uA * (uFill + 0.85 * ln)); }`,
  });
  const frontGroup = new THREE.Group(); frontGroup.name = 'fronts';
  const fronts = D.map((d, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), frontMat());
    m.matrixAutoUpdate = false; m.renderOrder = 8; m.frustumCulled = false; m.visible = false; m.name = d.name + ' front';
    frontGroup.add(m); return m;
  });
  function placeFronts(t, alpha) {
    D.forEach((d, i) => {
      const j = (i + 1) % 3, k = (i + 2) % 3, a = D[j].n.clone().multiplyScalar(Math.max(t[j], 1e-4)), b = D[k].n.clone().multiplyScalar(Math.max(t[k], 1e-4));
      const c = corner.clone().addScaledVector(d.n, t[i]).addScaledVector(a, 0.5).addScaledVector(b, 0.5);
      const m = fronts[i];
      m.matrix.makeBasis(a, b, d.n).setPosition(c); m.matrixWorldNeedsUpdate = true;
      m.material.uniforms.uSize.value.set(Math.max(t[j], 1e-4), Math.max(t[k], 1e-4));
      m.material.uniforms.uA.value = alpha;
    });
  }

  /* ---------- projector lines: from each drawing to a key point, stopping at the front ---------- */
  function projectors(points, { width = 1.05, nodeSize = 7 } = {}) {
    const P = points.map(V3), N = P.length;
    const geo = new LineSegmentsGeometry(); geo.setPositions(new Float32Array(N * 18));
    const mat = new LineMaterial({ color: red, linewidth: width, transparent: true, opacity: 0.85, depthWrite: false });
    const lines = new LineSegments2(geo, mat); lines.frustumCulled = false; lines.renderOrder = 7;
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    const nm = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, uniforms: { uS: { value: nodeSize }, uA: { value: 1 }, uC: { value: red } },
      vertexShader: 'uniform float uS; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = uS; }',
      fragmentShader: `uniform float uA; uniform vec3 uC; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        float ring = smoothstep(0.5, 0.42, d) * smoothstep(0.2, 0.3, d); gl_FragColor = vec4(uC, uA * max(ring, step(d, 0.14))); }`,
    });
    const nodes = new THREE.Points(ng, nm); nodes.frustumCulled = false; nodes.renderOrder = 9;
    const group = new THREE.Group(); group.name = 'projectors'; group.add(lines, nodes);
    const arr = geo.attributes.instanceStart.data.array, np = ng.attributes.position.array;
    const foot = new THREE.Vector3(), end = new THREE.Vector3();
    function update(t, alpha) {
      group.visible = alpha > 0.002; if (!group.visible) return 0;
      let n = 0;
      P.forEach((p, i) => {
        const dd = dist(p);
        D.forEach((d, k) => {
          foot.copy(p).addScaledVector(d.n, -dd[k]);                       // the point drawn on that sheet
          end.copy(foot).addScaledVector(d.n, Math.min(Math.max(t[k], 0), dd[k]));   // as far as the front has carried it
          arr.set([foot.x, foot.y, foot.z, end.x, end.y, end.z], i * 18 + k * 6);
        });
        if (dd.every((x, k) => x <= t[k])) { np.set([p.x, p.y, p.z], n * 3); n++; }   // a node once all three agree
      });
      geo.attributes.instanceStart.data.needsUpdate = true; ng.attributes.position.needsUpdate = true; ng.setDrawRange(0, n);
      mat.opacity = 0.85 * alpha; nm.uniforms.uA.value = alpha;
      return n;
    }
    return { group, update, lineMaterial: mat, nodeMaterial: nm, points: P };
  }

  /* ---------- the story's two numbers ---------- */
  // projection: 0 nothing, 1 the whole model in ink. material: 0 all ink, 1 all material. Ferrow never lets the
  // material start before the projection has finished.
  function set({ projection = state.projection, material = state.material } = {}) {
    const f = clamp01(projection), m = clamp01(material);
    state.projection = f; state.material = m;
    const t = f <= 0.0005 ? [-1, -1, -1] : f >= 0.9995 ? [OPEN, OPEN, OPEN] : [f * R.x, f * R.y, f * R.z];
    state.travelled = t;
    uniforms.uFtFront.value.set(...t);
    const mid = f > 0.0005 && f < 0.9995;
    uniforms.uFtFrontOn.value = mid ? 1 : 0;
    state.sweep = m <= 0 ? -OPEN : m >= 1 ? OPEN : swRange[0] + (swRange[1] - swRange[0]) * m;
    uniforms.uFtSweep.value = state.sweep;
    uniforms.uFtSweepOn.value = m > 0.001 && m < 0.999 ? 1 : 0;
    fronts.forEach((fm) => { fm.visible = mid; });
    if (mid) placeFronts([f * R.x, f * R.y, f * R.z], ss(0, 0.04, f) * (1 - ss(0.96, 1, f)));
    return state;
  }

  /* ---------- the drawings are renders of the model ---------- */
  function camera(i, depth = 200) {
    const d = D[i];
    const cam = new THREE.OrthographicCamera(-d.w / 2, d.w / 2, d.h / 2, -d.h / 2, 0.05, depth);
    cam.position.copy(d.center).addScaledVector(d.n, depth / 2); cam.up.copy(d.v); cam.lookAt(d.center);
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    return cam;
  }
  // the matrix that lays a PlaneGeometry(1, 1) over drawing i, its uv matching the drawing's camera exactly
  const panelMatrix = (i, lift = 0) => { const d = D[i]; return new THREE.Matrix4().makeBasis(d.u.clone().multiplyScalar(d.w), d.v.clone().multiplyScalar(d.h), d.n).setPosition(d.center.clone().addScaledVector(d.n, lift)); };
  // where a world point lands on drawing i, as uv (0 to 1)
  const toSheet = (i, p) => { const d = D[i], q = V3(p).sub(d.o); return [q.dot(d.u) / d.w, q.dot(d.v) / d.h]; };
  // Render drawing i of `root` (the model only) in ink: 1 paper, 0 ink. cut: [plan, elevation, section] distances,
  // the fronts parked where the drawing cuts the model (a plan cut 1.2 m above the floor is the plan's front at that
  // height). lines: [{ material, width }], the ink lines' materials and their pens in pixels of the drawing.
  function renderDrawing(renderer, root, i, { ppm = 160, cut = [OPEN, OPEN, OPEN], lines = [], samples = 4 } = {}) {
    const d = D[i], w = Math.round(d.w * ppm), h = Math.round(d.h * ppm);
    const rt = new THREE.WebGLRenderTarget(w, h, { samples, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
    const keep = { front: uniforms.uFtFront.value.clone(), frontOn: uniforms.uFtFrontOn.value, sweep: uniforms.uFtSweep.value, sweepOn: uniforms.uFtSweepOn.value,
      width: lines.map((l) => l.material.linewidth), clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(),
      target: renderer.getRenderTarget(), viewport: renderer.getViewport(new THREE.Vector4()) };
    uniforms.uFtFront.value.set(...cut); uniforms.uFtFrontOn.value = 0; uniforms.uFtSweep.value = -OPEN; uniforms.uFtSweepOn.value = 0; uniforms.uFtDraw.value = 1;
    lines.forEach((l) => { l.material.linewidth = l.width; });
    // r180's LineSegments2 sets its material's resolution from renderer.getViewport() before every draw (r160 did not),
    // so a resolution set by hand is overwritten and the pens come out as thick as the canvas is small. Set the viewport
    // to the drawing's size first: the render target still draws into its own full size.
    renderer.setViewport(0, 0, w, h);
    renderer.setClearColor(0xffffff, 1); renderer.setRenderTarget(rt); renderer.clear();
    renderer.render(root, camera(i));
    renderer.setRenderTarget(keep.target); renderer.setViewport(keep.viewport); renderer.setClearColor(keep.clear, keep.alpha);
    uniforms.uFtFront.value.copy(keep.front); uniforms.uFtFrontOn.value = keep.frontOn; uniforms.uFtSweep.value = keep.sweep; uniforms.uFtSweepOn.value = keep.sweepOn; uniforms.uFtDraw.value = 0;
    lines.forEach((l, k) => { l.material.linewidth = keep.width[k]; });
    return rt;
  }

  // For a paper material's fragment shader: declare with PAPER_GLSL, then ftOutline(worldPos, panelIndex) is the red
  // line where the fronts cross that sheet. Together the three sheets outline the box the model may appear in.
  const PAPER_GLSL = COMMON.replace('varying vec3 vFtP;', '') + /* glsl */`
float ftOutline(vec3 p, int panel) {
  vec3 d = ftDist(p), e = abs(d - uFtFront), w = fwidth(e) * 1.3 + 1e-5;
  vec3 ln = 1.0 - smoothstep(w * 0.6, w * 1.6, e), inside = step(d, uFtFront + 0.01);
  float l = 0.0;
  for (int j = 0; j < 3; j++) { if (j == panel) continue; float k = ln[j];
    for (int i = 0; i < 3; i++) if (i != j && i != panel) k *= inside[i];
    l = max(l, k); }
  return l * uFtFrontOn;
}`;

  return { drawings: D, corner, axes, reach: R, uniforms, state, set, dist, inside, cutAt, appearsAt, patchSolid, depthMaterial, patchLines, inkLines,
    frontGroup, fronts, projectors, camera, panelMatrix, toSheet, renderDrawing, PAPER_GLSL, sweepNormal: swN, sweepRange: swRange };
}
