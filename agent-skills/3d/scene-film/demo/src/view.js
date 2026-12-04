// THE TECHNIQUE, part 1: the view hook. One function draws any view of the scene into any 2D canvas:
//   view(canvas, { eye: [x, y, z], look: [x, y, z], fov, s, T, dof })
// It fills the canvas's own width x height in pixels. The page's live loop calls it every frame, and
// scripts/render-film.mjs calls it once per film frame, so both draw with the same renderer, the same scene and the
// same numbers. Ferrow's was window.__view in js/sections.js: the page's one renderer draws into the top-left corner of
// its own canvas, and the corner is copied into the target in the same task. Nothing extra goes to the GPU.
import * as THREE from 'three'

export function createView({ scene, set }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(1)                                   // the hook works in the target's own pixels
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, .1, 900)
  let cw = 0, ch = 0
  const fit = (w, h) => { if (w > cw || h > ch) { cw = Math.max(cw, w); ch = Math.max(ch, h); renderer.setSize(cw, ch, false) } }

  // The lens, for films only (Ferrow's r20 dof in js/ssao.js, ported): each pixel gathers a disc whose radius is its
  // thin-lens circle of confusion, |1/focus - 1/z| x k x focus, capped. k and the cap are pixels on a 1920 wide frame.
  let rt = null
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { tCol: { value: null }, tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uFocus: { value: 12 }, uK: { value: 1 }, uMax: { value: 6 }, uRes: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D tCol, tDepth; uniform mat4 uInv; uniform float uFocus, uK, uMax; uniform vec2 uRes; varying vec2 vUv;
      float zAt(vec2 uv){ float d = textureLod(tDepth, uv, 0.0).x; vec4 p = uInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return -p.z / p.w; }
      float coc(float z){ return clamp(abs(1.0 / uFocus - 1.0 / max(z, .1)) * uK, 0.0, uMax); }
      void main(){
        float z0 = zAt(vUv), c0 = coc(z0); vec3 acc = textureLod(tCol, vUv, 0.0).rgb; float ws = 1.0;
        if (c0 > .6) for (int i = 1; i < 24; i++) {
          float r = sqrt(float(i) / 24.0) * c0, a = float(i) * 2.39996; vec2 uv = vUv + vec2(cos(a), sin(a)) * r / uRes;
          float zi = zAt(uv), ci = coc(zi);
          float w = smoothstep(r - .5, r + .5, max(ci, zi > z0 ? c0 : 0.0));   // no sharp thing bleeds onto a blur
          acc += textureLod(tCol, uv, 0.0).rgb * w; ws += w;
        }
        gl_FragColor = vec4(acc / ws, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  }))
  quad.frustumCulled = false
  const qScene = new THREE.Scene(); qScene.add(quad)
  const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  return function view(cv, o) {
    const w = cv.width, h = cv.height
    if (w < 2 || h < 2) return
    fit(w, h)
    renderer.toneMappingExposure = set(o.s, o.T)            // the light from s, the fire from T: nothing else
    camera.position.set(...o.eye); camera.up.set(0, 1, 0); camera.lookAt(...o.look)
    camera.fov = o.fov; camera.aspect = w / h; camera.updateProjectionMatrix(); camera.updateMatrixWorld()
    if (o.dof) {
      if (!rt || rt.width !== w || rt.height !== h) {
        rt?.dispose()
        rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h) })
      }
      // the scene into a target (linear light: three tone maps only on the way to the canvas), then the gather onto
      // the canvas, which tone maps and converts to sRGB like a plain render would
      renderer.setRenderTarget(rt); renderer.render(scene, camera)
      const [focus, k, max] = o.dof, px = w / 1920, u = quad.material.uniforms
      u.tCol.value = rt.texture; u.tDepth.value = rt.depthTexture; u.uInv.value.copy(camera.projectionMatrixInverse)
      u.uFocus.value = focus; u.uK.value = k * focus * px; u.uMax.value = max * px; u.uRes.value.set(w, h)
      renderer.setRenderTarget(null)
      renderer.setViewport(0, ch - h, w, h); renderer.setScissor(0, ch - h, w, h); renderer.setScissorTest(true)
      renderer.render(qScene, qCam)
    } else {
      renderer.setRenderTarget(null)
      renderer.setViewport(0, ch - h, w, h); renderer.setScissor(0, ch - h, w, h); renderer.setScissorTest(true)
      renderer.render(scene, camera)
    }
    renderer.setScissorTest(false)
    // the corner, copied out in the same task (the drawing buffer is not kept past it)
    cv.getContext('2d').drawImage(renderer.domElement, 0, 0, w, h, 0, 0, w, h)
  }
}
